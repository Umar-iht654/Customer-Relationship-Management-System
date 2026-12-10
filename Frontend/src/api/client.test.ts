import { http, HttpResponse } from 'msw';
import { describe, expect, it, vi } from 'vitest';
import { authResult, testUser } from '../test/fixtures.ts';
import { apiError, apiUrl, server } from '../test/server.ts';
import { api, refreshSession, unwrap } from './client.ts';
import { ApiError, isApiError } from './errors.ts';
import { getAccessToken, onSessionEnded, setAccessToken } from './session.ts';

/** /auth/me that accepts only `validToken`, and says TOKEN_EXPIRED for anything else. */
function meAcceptingOnly(validToken: string, seen: (string | null)[] = []) {
  return http.get(apiUrl('/auth/me'), ({ request }) => {
    const auth = request.headers.get('Authorization');
    seen.push(auth);
    return auth === `Bearer ${validToken}`
      ? HttpResponse.json({ data: testUser })
      : apiError(401, 'TOKEN_EXPIRED', 'Access token expired');
  });
}

function refreshReturning(...tokens: string[]) {
  const calls = { count: 0 };
  const handler = http.post(apiUrl('/auth/refresh'), () => {
    const token = tokens[Math.min(calls.count, tokens.length - 1)] ?? 'fresh';
    calls.count += 1;
    return HttpResponse.json({ data: authResult(token) });
  });
  return { handler, calls };
}

describe('api client', () => {
  it('sends the access token and cookies, and returns the typed body', async () => {
    // Spy on fetch itself: MSW hands handlers a copy of the request without `credentials`.
    const fetchSpy = vi.spyOn(globalThis, 'fetch');
    server.use(http.get(apiUrl('/auth/me'), () => HttpResponse.json({ data: testUser })));
    setAccessToken('token-123');

    const { data } = await unwrap(api.GET('/auth/me'));

    expect(data.email).toBe(testUser.email);
    const request = fetchSpy.mock.calls[0]?.[0] as Request;
    expect(request.headers.get('Authorization')).toBe('Bearer token-123');
    expect(request.credentials).toBe('include');
  });

  it('refreshes an expired access token once and retries the call', async () => {
    const seen: (string | null)[] = [];
    const refresh = refreshReturning('fresh-token');
    server.use(meAcceptingOnly('fresh-token', seen), refresh.handler);
    setAccessToken('expired-token');

    const { data } = await unwrap(api.GET('/auth/me'));

    expect(data.id).toBe(testUser.id);
    expect(seen).toEqual(['Bearer expired-token', 'Bearer fresh-token']);
    expect(refresh.calls.count).toBe(1);
    expect(getAccessToken()).toBe('fresh-token');
  });

  it('resends the request body when retrying', async () => {
    const bodies: unknown[] = [];
    const refresh = refreshReturning('fresh-token');
    server.use(
      refresh.handler,
      http.post(apiUrl('/customers'), async ({ request }) => {
        bodies.push(await request.json());
        if (request.headers.get('Authorization') !== 'Bearer fresh-token') {
          return apiError(401, 'TOKEN_EXPIRED');
        }
        return HttpResponse.json({ data: { id: 'new' } }, { status: 201 });
      }),
    );
    setAccessToken('expired-token');

    await api.POST('/customers', { body: { firstName: 'Grace', lastName: 'Hopper' } });

    expect(bodies).toEqual([
      { firstName: 'Grace', lastName: 'Hopper' },
      { firstName: 'Grace', lastName: 'Hopper' },
    ]);
  });

  it('shares one refresh between calls that expire at the same time', async () => {
    const refresh = refreshReturning('fresh-token');
    server.use(meAcceptingOnly('fresh-token'), refresh.handler);
    setAccessToken('expired-token');

    const results = await Promise.all([
      unwrap(api.GET('/auth/me')),
      unwrap(api.GET('/auth/me')),
      unwrap(api.GET('/auth/me')),
    ]);

    expect(results).toHaveLength(3);
    expect(refresh.calls.count).toBe(1);
  });

  it('retries a refresh once when another tab rotated the cookie (REFRESH_CONFLICT)', async () => {
    let calls = 0;
    server.use(
      http.post(apiUrl('/auth/refresh'), () => {
        calls += 1;
        return calls === 1
          ? apiError(409, 'REFRESH_CONFLICT')
          : HttpResponse.json({ data: authResult('after-conflict') });
      }),
    );

    const session = await refreshSession();

    expect(session?.accessToken).toBe('after-conflict');
    expect(calls).toBe(2);
  });

  it('ends the session when the refresh token is no longer valid', async () => {
    const ended = vi.fn();
    const unsubscribe = onSessionEnded(ended);
    server.use(
      meAcceptingOnly('never'),
      http.post(apiUrl('/auth/refresh'), () => apiError(401, 'SESSION_EXPIRED')),
    );
    setAccessToken('expired-token');

    const error: unknown = await unwrap(api.GET('/auth/me')).catch((e: unknown) => e);
    unsubscribe();

    expect(isApiError(error, 'TOKEN_EXPIRED')).toBe(true);
    expect(ended).toHaveBeenCalledOnce();
    expect(getAccessToken()).toBeNull();
  });

  it('ends the session when the server revokes the access token', async () => {
    const ended = vi.fn();
    const unsubscribe = onSessionEnded(ended);
    server.use(http.get(apiUrl('/auth/me'), () => apiError(401, 'UNAUTHORIZED')));
    setAccessToken('revoked-token');

    await expect(unwrap(api.GET('/auth/me'))).rejects.toThrow(ApiError);
    unsubscribe();

    expect(ended).toHaveBeenCalledOnce();
  });

  it('does not refresh or end a session for a 401 when no one is signed in', async () => {
    const ended = vi.fn();
    const unsubscribe = onSessionEnded(ended);
    server.use(
      http.post(apiUrl('/auth/login'), () =>
        apiError(401, 'INVALID_CREDENTIALS', 'Wrong email or password'),
      ),
    );

    const error: unknown = await unwrap(
      api.POST('/auth/login', { body: { email: 'a@example.com', password: 'nope' } }),
    ).catch((e: unknown) => e);
    unsubscribe();

    expect(error).toMatchObject({
      status: 401,
      code: 'INVALID_CREDENTIALS',
      message: 'Wrong email or password',
    });
    expect(ended).not.toHaveBeenCalled();
  });

  it('turns API errors into ApiError with the code, details and request id', async () => {
    server.use(
      http.get(apiUrl('/customers/{id}').replace('{id}', ':id'), () =>
        HttpResponse.json(
          {
            error: {
              code: 'VALIDATION_ERROR',
              message: 'Invalid request',
              details: [{ path: 'id', message: 'Invalid UUID' }],
              requestId: 'req-42',
            },
          },
          { status: 400 },
        ),
      ),
    );

    const error: unknown = await unwrap(
      api.GET('/customers/{id}', { params: { path: { id: 'not-a-uuid' } } }),
    ).catch((e: unknown) => e);

    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({
      status: 400,
      code: 'VALIDATION_ERROR',
      details: [{ path: 'id', message: 'Invalid UUID' }],
      requestId: 'req-42',
    });
  });

  it('handles error responses that are not in the API format', async () => {
    server.use(http.get(apiUrl('/health'), () => new HttpResponse('Bad gateway', { status: 502 })));

    await expect(unwrap(api.GET('/health'))).rejects.toMatchObject({
      status: 502,
      code: 'INTERNAL_ERROR',
    });
  });

  it('reports network failures as NETWORK_ERROR', async () => {
    server.use(http.get(apiUrl('/health'), () => HttpResponse.error()));

    await expect(unwrap(api.GET('/health'))).rejects.toMatchObject({
      status: 0,
      code: 'NETWORK_ERROR',
    });
  });
});
