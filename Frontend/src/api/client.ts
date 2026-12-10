/**
 * The typed API client. Paths, parameters, request bodies and responses all come from the
 * backend's OpenAPI document (see types.ts), so a call that doesn't match the API is a
 * compile error:
 *
 *   const { data } = await unwrap(api.GET('/customers/{id}', { params: { path: { id } } }));
 *
 * Every call sends the in-memory access token and the browser's cookies. When the access
 * token has expired the client refreshes it once (shared by all calls in flight) and retries,
 * so callers never see TOKEN_EXPIRED.
 */
import createClient from 'openapi-fetch';
import { API_BASE_URL } from '../config/env.ts';
import { ApiError, ErrorCode } from './errors.ts';
import { endSession, getAccessToken, setAccessToken } from './session.ts';
import type { AuthResult, paths } from './types.ts';

/** fetch, with network failures turned into ApiError (cancellations are passed through). */
async function send(request: Request): Promise<Response> {
  try {
    return await fetch(request);
  } catch (error) {
    if (request.signal.aborted) throw error;
    throw ApiError.network(error);
  }
}

/** Sends `request` with the current access token, refreshing it once if it has expired. */
async function sendAuthenticated(request: Request): Promise<Response> {
  const retry = request.clone(); // a body can only be sent once
  const token = getAccessToken();
  if (token) request.headers.set('Authorization', `Bearer ${token}`);

  const response = await send(request);
  if (response.status !== 401 || !token) return response;

  const code = await errorCode(response);
  if (code !== ErrorCode.TOKEN_EXPIRED) {
    // The token we sent was revoked (logout everywhere, session deleted): the session is over.
    if (code === ErrorCode.UNAUTHORIZED) endSession();
    return response;
  }

  // Another call may already have refreshed while this one was in flight.
  const current =
    getAccessToken() !== token ? getAccessToken() : (await refreshSession())?.accessToken;
  if (!current) {
    endSession();
    return response;
  }
  retry.headers.set('Authorization', `Bearer ${current}`);
  return send(retry);
}

async function errorCode(response: Response): Promise<string | undefined> {
  const body: unknown = await response
    .clone()
    .json()
    .catch(() => null);
  if (typeof body !== 'object' || body === null || !('error' in body)) return undefined;
  const { error } = body;
  return typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    typeof error.code === 'string'
    ? error.code
    : undefined;
}

const clientOptions = { baseUrl: API_BASE_URL, credentials: 'include' } as const;

/** The client for all API calls. */
export const api = createClient<paths>({ ...clientOptions, fetch: sendAuthenticated });

/** Without the refresh-and-retry logic: used for the refresh call itself. */
const sessionClient = createClient<paths>({ ...clientOptions, fetch: send });

let refreshInFlight: Promise<AuthResult | null> | null = null;

/**
 * Exchanges the refresh cookie for a new access token. Resolves to null when there is no
 * valid session (log in again). Concurrent callers share one request, because the API
 * rotates the refresh token on every use.
 */
export function refreshSession(): Promise<AuthResult | null> {
  refreshInFlight ??= doRefresh().finally(() => {
    refreshInFlight = null;
  });
  return refreshInFlight;
}

async function doRefresh(): Promise<AuthResult | null> {
  for (let attempt = 1; ; attempt++) {
    const { data, error, response } = await sessionClient.POST('/auth/refresh');
    if (data) {
      setAccessToken(data.data.accessToken);
      return data.data;
    }
    // Another tab rotated the cookie at the same moment; the browser now holds the new one.
    if (response.status === 409 && attempt === 1) continue;
    if (response.status === 401) {
      setAccessToken(null);
      return null;
    }
    throw ApiError.fromResponse(response, error);
  }
}

/**
 * Returns the response body of an openapi-fetch call, or throws an ApiError.
 * For 204 responses it returns undefined.
 */
export async function unwrap<T>(
  call: Promise<{ data?: T; error?: unknown; response: Response }>,
): Promise<T> {
  const { data, error, response } = await call;
  if (!response.ok) throw ApiError.fromResponse(response, error);
  return data as T;
}
