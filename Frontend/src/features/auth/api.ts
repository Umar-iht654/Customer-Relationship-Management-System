import { type QueryClient, matchQuery } from '@tanstack/react-query';
import { api, refreshSession, unwrap } from '../../api/client.ts';
import { setAccessToken } from '../../api/session.ts';
import type { LoginRequest, RegisterRequest, User } from '../../api/types.ts';

export const authKeys = {
  all: ['auth'] as const,
  /** The signed-in user, or null when signed out. */
  session: () => [...authKeys.all, 'session'] as const,
};

/**
 * Marks the user signed out and forgets every cached CRM record. The session query is
 * updated rather than removed, so mounted guards (RequireAuth) see the change and redirect.
 */
export function clearSessionData(queryClient: QueryClient): void {
  const sessionKey = authKeys.session();
  queryClient.setQueryData(sessionKey, null);
  queryClient.removeQueries({
    predicate: (query) => !matchQuery({ queryKey: sessionKey, exact: true }, query),
  });
}

/** Restores the session from the refresh cookie (e.g. after a page reload). */
export async function restoreSession(): Promise<User | null> {
  const session = await refreshSession();
  return session?.user ?? null;
}

export async function login(credentials: LoginRequest): Promise<User> {
  const { data } = await unwrap(api.POST('/auth/login', { body: credentials }));
  setAccessToken(data.accessToken);
  return data.user;
}

/** Creates an account. The API signs the new user in straight away, like a login. */
export async function register(details: RegisterRequest): Promise<User> {
  const { data } = await unwrap(api.POST('/auth/register', { body: details }));
  setAccessToken(data.accessToken);
  return data.user;
}

/** Ends the session on the server. The local token is cleared even if the call fails. */
export async function logout(): Promise<void> {
  try {
    await unwrap(api.POST('/auth/logout'));
  } finally {
    setAccessToken(null);
  }
}
