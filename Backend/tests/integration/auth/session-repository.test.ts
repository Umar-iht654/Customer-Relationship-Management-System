/**
 * The race guard in refresh-token rotation, tested below the HTTP layer where
 * two rotations of the same token can be made to overlap deterministically.
 */
import { beforeEach, describe, expect, it } from 'vitest';
import { sessionRepository } from '../../../src/modules/auth/session.repository.js';
import { createTestUser, prisma, resetDatabase } from '../../helpers/db.js';

beforeEach(resetDatabase);

async function createSession() {
  const user = await createTestUser();
  const now = new Date();
  const session = await sessionRepository.createWithRefreshToken({
    userId: user.id,
    expiresAt: new Date(now.getTime() + 60_000),
    userAgent: null,
    ipAddress: null,
    refreshTokenHash: 'a'.repeat(64),
    refreshTokenExpiresAt: new Date(now.getTime() + 60_000),
    now,
  });
  const token = await prisma.refreshToken.findFirstOrThrow({ where: { sessionId: session.id } });
  return { session, token, user };
}

const rotation = (sessionId: string, tokenId: string, newHash: string) =>
  sessionRepository.rotateRefreshToken({
    tokenId,
    sessionId,
    newTokenHash: newHash,
    newTokenExpiresAt: new Date(Date.now() + 60_000),
    now: new Date(),
  });

describe('sessionRepository.rotateRefreshToken', () => {
  it('lets only one of two overlapping rotations of the same token succeed', async () => {
    const { session, token } = await createSession();

    const outcomes = await Promise.all([
      rotation(session.id, token.id, 'b'.repeat(64)),
      rotation(session.id, token.id, 'c'.repeat(64)),
    ]);

    expect(outcomes.sort()).toEqual(['already-rotated', 'rotated']);
    // Exactly one live successor token exists.
    expect(await prisma.refreshToken.count({ where: { rotatedAt: null } })).toBe(1);
  });

  it('refuses to rotate a token that was already rotated', async () => {
    const { session, token } = await createSession();

    expect(await rotation(session.id, token.id, 'b'.repeat(64))).toBe('rotated');
    expect(await rotation(session.id, token.id, 'c'.repeat(64))).toBe('already-rotated');
    expect(await prisma.refreshToken.count()).toBe(2);
  });

  it('refuses to rotate within a revoked session and issues nothing', async () => {
    const { session, token, user } = await createSession();
    await sessionRepository.revoke(session.id, user.id, 'LOGOUT', new Date());

    expect(await rotation(session.id, token.id, 'b'.repeat(64))).toBe('session-revoked');
    expect(await prisma.refreshToken.count()).toBe(1);
    expect((await prisma.refreshToken.findFirstOrThrow()).rotatedAt).toBeNull();
  });
});

describe('sessionRepository.revoke', () => {
  it("can't revoke another user's session", async () => {
    const { session } = await createSession();
    const stranger = await createTestUser();

    expect(await sessionRepository.revoke(session.id, stranger.id, 'LOGOUT', new Date())).toBe(0);
    expect((await prisma.session.findFirstOrThrow()).revokedAt).toBeNull();
  });
});
