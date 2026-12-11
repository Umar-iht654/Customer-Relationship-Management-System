import { api, unwrap } from '../../api/client.ts';
import { setAccessToken } from '../../api/session.ts';
import type { ChangePasswordRequest, UpdateProfileRequest, User } from '../../api/types.ts';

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

/** Changes the user's name, business name and/or time zone; returns the updated user. */
export async function updateProfile(body: UpdateProfileRequest): Promise<User> {
  const { data } = await unwrap(api.PATCH('/auth/me', { body }));
  return data;
}

/** Changes the password (other sessions are signed out); returns how many were. */
export async function changePassword(body: ChangePasswordRequest) {
  const { data } = await unwrap(api.POST('/auth/password', { body }));
  return data;
}
