/**
 * The access token lives in memory only (never localStorage), so page scripts injected via
 * XSS can't read it from storage and it disappears on reload. The refresh token is an
 * httpOnly cookie the browser manages; `refreshSession()` in client.ts swaps it for a new
 * access token.
 */
let accessToken: string | null = null;
const sessionEndedListeners = new Set<() => void>();

export function getAccessToken(): string | null {
  return accessToken;
}

export function setAccessToken(token: string | null): void {
  accessToken = token;
}

/**
 * Called when the server ends the session (refresh token expired or revoked, access token
 * revoked). Returns an unsubscribe function.
 */
export function onSessionEnded(listener: () => void): () => void {
  sessionEndedListeners.add(listener);
  return () => sessionEndedListeners.delete(listener);
}

export function endSession(): void {
  accessToken = null;
  for (const listener of sessionEndedListeners) listener();
}
