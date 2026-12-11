import { api, unwrap } from '../../api/client.ts';
import { setAccessToken } from '../../api/session.ts';

export const settingsKeys = {
  all: ['settings'] as const,
  sessions: () => [...settingsKeys.all, 'sessions'] as const,
};

export async function fetchSessions(signal?: AbortSignal) {
  const { data } = await unwrap(api.GET('/auth/sessions', { signal }));
  return data;
}

/** Signs out one session (another device). */
export async function revokeSession(sessionId: string): Promise<void> {
  await unwrap(api.DELETE('/auth/sessions/{sessionId}', { params: { path: { sessionId } } }));
}

/** Signs out every session, including this one. */
export async function logoutEverywhere(): Promise<void> {
  await unwrap(api.POST('/auth/logout-all'));
  setAccessToken(null);
}
