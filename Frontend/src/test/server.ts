/**
 * Mock API for tests (MSW intercepts fetch, so the real API client runs unchanged).
 * By default the visitor is signed out, and the read endpoints describe an empty account,
 * so a page that loads incidental data doesn't fail the test. Override per test with
 * `server.use()`.
 */
import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import { API_BASE_URL } from '../config/env.ts';
import type { ErrorResponse } from '../api/types.ts';
import { authResult, contactStats, customerPage, customerStats, session } from './fixtures.ts';

/** Absolute URL of an API path, matching what the client requests. */
export const apiUrl = (path: string) => `${API_BASE_URL}${path}`;

/** An error response in the API's format. */
export function apiError(status: number, code: string, message = code) {
  return HttpResponse.json<ErrorResponse>(
    { error: { code, message, requestId: 'test-request-id' } },
    { status },
  );
}

/** Use in `server.use()` to start the test signed in. */
export const signedIn = http.post(apiUrl('/auth/refresh'), () =>
  HttpResponse.json({ data: authResult() }),
);

export const defaultHandlers = [
  // No refresh cookie: nobody is signed in.
  http.post(apiUrl('/auth/refresh'), () => apiError(401, 'UNAUTHORIZED', 'Not signed in')),
  http.get(apiUrl('/customers'), () => HttpResponse.json(customerPage([]))),
  http.get(apiUrl('/dashboard/customers'), () => HttpResponse.json({ data: customerStats() })),
  http.get(apiUrl('/dashboard/contact-history'), () => HttpResponse.json({ data: contactStats() })),
  http.get(apiUrl('/dashboard/activity'), () => HttpResponse.json({ data: [] })),
  http.get(apiUrl('/auth/sessions'), () => HttpResponse.json({ data: [session()] })),
  http.get(apiUrl('/reminders'), () =>
    HttpResponse.json({ data: [], meta: { limit: 25, hasMore: false, nextCursor: null } }),
  ),
  http.get(apiUrl('/reminders/counts'), () =>
    HttpResponse.json({ data: { overdue: 0, today: 0, upcoming: 0, open: 0, completed: 0 } }),
  ),
  http.get(apiUrl('/customers/:customerId/notes'), () =>
    HttpResponse.json({ data: [], meta: { limit: 10, hasMore: false, nextCursor: null } }),
  ),
];

export const server = setupServer(...defaultHandlers);
