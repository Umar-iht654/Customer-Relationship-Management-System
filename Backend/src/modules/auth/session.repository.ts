import type { SessionRevocationReason } from '../../generated/prisma/client.js';
import { prisma } from '../../lib/prisma.js';

const DAY_MS = 24 * 60 * 60 * 1000;
/** Revoked sessions are kept this long (for the user's session history) before being purged. */
const REVOKED_RETENTION_MS = 7 * DAY_MS;

export interface NewSession {
  userId: string;
  expiresAt: Date;
  userAgent: string | null;
  ipAddress: string | null;
  refreshTokenHash: string;
  refreshTokenExpiresAt: Date;
  now: Date;
}

export interface RotateRefreshToken {
  tokenId: string;
  sessionId: string;
  newTokenHash: string;
  newTokenExpiresAt: Date;
  now: Date;
}

export type RotationOutcome = 'rotated' | 'already-rotated' | 'session-revoked';

/**
 * Session and refresh-token persistence. Every query that acts on behalf of a
 * user is scoped by `userId`; lookups by token hash are the only exception,
 * because the token itself is the credential.
 */
export const sessionRepository = {
  createWithRefreshToken(input: NewSession) {
    return prisma.session.create({
      data: {
        userId: input.userId,
        expiresAt: input.expiresAt,
        lastUsedAt: input.now,
        userAgent: input.userAgent,
        ipAddress: input.ipAddress,
        refreshTokens: {
          create: { tokenHash: input.refreshTokenHash, expiresAt: input.refreshTokenExpiresAt },
        },
      },
    });
  },

  findRefreshTokenByHash(tokenHash: string) {
    return prisma.refreshToken.findUnique({ where: { tokenHash }, include: { session: true } });
  },

  /**
   * Atomically swaps a refresh token for a new one. The conditional updates make
   * this safe under concurrency: if two requests present the same token at once,
   * exactly one wins and the other gets `already-rotated`.
   */
  rotateRefreshToken(input: RotateRefreshToken): Promise<RotationOutcome> {
    return prisma.$transaction(async (tx) => {
      const session = await tx.session.updateMany({
        where: { id: input.sessionId, revokedAt: null },
        data: { lastUsedAt: input.now },
      });
      if (session.count === 0) return 'session-revoked';

      const claimed = await tx.refreshToken.updateMany({
        where: { id: input.tokenId, rotatedAt: null },
        data: { rotatedAt: input.now },
      });
      if (claimed.count === 0) return 'already-rotated';

      await tx.refreshToken.create({
        data: {
          sessionId: input.sessionId,
          tokenHash: input.newTokenHash,
          expiresAt: input.newTokenExpiresAt,
        },
      });
      return 'rotated';
    });
  },

  /** True if the session exists, belongs to the user, isn't revoked and hasn't hit its absolute expiry. */
  async isActive(sessionId: string, userId: string, now: Date): Promise<boolean> {
    const session = await prisma.session.findFirst({
      where: { id: sessionId, userId, revokedAt: null, expiresAt: { gt: now } },
      select: { id: true },
    });
    return session !== null;
  },

  /** Sessions that can still be refreshed (not revoked, not past absolute or idle expiry). */
  listActive(userId: string, now: Date) {
    return prisma.session.findMany({
      where: {
        userId,
        revokedAt: null,
        expiresAt: { gt: now },
        refreshTokens: { some: { rotatedAt: null, expiresAt: { gt: now } } },
      },
      select: {
        id: true,
        createdAt: true,
        lastUsedAt: true,
        expiresAt: true,
        userAgent: true,
        ipAddress: true,
      },
      orderBy: { lastUsedAt: 'desc' },
    });
  },

  /** Returns the number of sessions revoked (0 if not found, not owned, or already revoked). */
  async revoke(
    sessionId: string,
    userId: string,
    reason: SessionRevocationReason,
    now: Date,
  ): Promise<number> {
    const result = await prisma.session.updateMany({
      where: { id: sessionId, userId, revokedAt: null },
      data: { revokedAt: now, revokedReason: reason },
    });
    return result.count;
  },

  async revokeAllForUser(
    userId: string,
    reason: SessionRevocationReason,
    now: Date,
  ): Promise<number> {
    const result = await prisma.session.updateMany({
      where: { userId, revokedAt: null },
      data: { revokedAt: now, revokedReason: reason },
    });
    return result.count;
  },

  /** Revokes all the user's sessions except one (the one making the request). */
  async revokeOthersForUser(
    userId: string,
    keepSessionId: string,
    reason: SessionRevocationReason,
    now: Date,
  ): Promise<number> {
    const result = await prisma.session.updateMany({
      where: { userId, revokedAt: null, id: { not: keepSessionId } },
      data: { revokedAt: now, revokedReason: reason },
    });
    return result.count;
  },

  /** Housekeeping on login: drop the user's expired and long-revoked sessions (tokens cascade). */
  async deleteStaleForUser(userId: string, now: Date): Promise<void> {
    await prisma.session.deleteMany({
      where: {
        userId,
        OR: [
          { expiresAt: { lte: now } },
          { revokedAt: { lte: new Date(now.getTime() - REVOKED_RETENTION_MS) } },
        ],
      },
    });
  },
};
