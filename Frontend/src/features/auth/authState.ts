import type { Location } from 'react-router';

/**
 * What the log in and sign up pages pass each other (and receive from RequireAuth) in
 * router state: the page to return to afterwards, and an email to start with.
 */
export interface AuthPageState {
  from?: Location;
  email?: string;
}

const DEFAULT_REDIRECT = '/dashboard';

export function readAuthState(state: unknown): AuthPageState {
  return (state as AuthPageState | null) ?? {};
}

/** Where to go once signed in: the page RequireAuth sent us from, or the dashboard. */
export function redirectTarget(state: unknown): string {
  const { from } = readAuthState(state);
  return from ? `${from.pathname}${from.search}${from.hash}` : DEFAULT_REDIRECT;
}
