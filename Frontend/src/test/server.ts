/**
 * Mock API for tests (MSW intercepts fetch, so the real API client runs unchanged).
 * The default handlers describe a signed-out visitor; override per test with `server.use()`.
 */
import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import { API_BASE_URL } from '../config/env.ts';
import type { ErrorResponse } from '../api/types.ts';

/** Absolute URL of an API path, matching what the client requests. */
export const apiUrl = (path: string) => `${API_BASE_URL}${path}`;

/** An error response in the API's format. */
export function apiError(status: number, code: string, message = code) {
  return HttpResponse.json<ErrorResponse>(
    { error: { code, message, requestId: 'test-request-id' } },
    { status },
  );
}

export const defaultHandlers = [
  // No refresh cookie: nobody is signed in.
  http.post(apiUrl('/auth/refresh'), () => apiError(401, 'UNAUTHORIZED', 'Not signed in')),
];

export const server = setupServer(...defaultHandlers);
