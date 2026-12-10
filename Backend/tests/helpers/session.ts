import { sessionRepository } from '../../src/modules/auth/session.repository.js';
import { signAccessToken } from '../../src/modules/auth/tokens.js';
import type { Prisma } from '../../src/generated/prisma/client.js';
import { createTestUser } from './db.js';

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * A user with a real, active session and a genuine access token, created directly
 * (no argon2 hashing, no rate limits) for tests of protected endpoints.
 */
export async function createAuthedUser(overrides: Partial<Prisma.UserCreateInput> = {}) {
  const user = await createTestUser(overrides);
  const now = new Date();
  const session = await sessionRepository.createWithRefreshToken({
    userId: user.id,
    expiresAt: new Date(now.getTime() + 30 * DAY_MS),
    userAgent: null,
    ipAddress: null,
    refreshTokenHash: Math.random().toString(16).slice(2).padEnd(64, '0').slice(0, 64),
    refreshTokenExpiresAt: new Date(now.getTime() + 7 * DAY_MS),
    now,
  });
  const { token } = await signAccessToken({ userId: user.id, sessionId: session.id });
  return { user, auth: { Authorization: `Bearer ${token}` } };
}
