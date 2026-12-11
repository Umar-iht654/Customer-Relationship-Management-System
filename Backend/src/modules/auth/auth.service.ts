import { env } from '../../config/env.js';
import { AppError } from '../../errors/AppError.js';
import { Prisma } from '../../generated/prisma/client.js';
import { logger } from '../../lib/logger.js';
import { hashPassword, passwordNeedsRehash, verifyPassword } from '../../lib/password.js';
import { type PublicUser, userRepository } from '../users/user.repository.js';
import type {
  ChangePasswordInput,
  LoginInput,
  RegisterInput,
  UpdateProfileInput,
} from './auth.schemas.js';
import { sessionRepository } from './session.repository.js';
import { generateRefreshToken, hashRefreshToken, signAccessToken } from './tokens.js';

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * If a just-rotated refresh token is presented again within this window, assume
 * a benign race (two tabs refreshing at once) rather than theft: answer with
 * REFRESH_CONFLICT so the client retries with the cookie the winner received.
 * Outside the window, reuse means the token was copied, so the session is revoked.
 */
export const REFRESH_REUSE_GRACE_MS = 10_000;

/** Who is making the request, recorded on the session for the "active sessions" list. */
export interface ClientContext {
  userAgent: string | null;
  ipAddress: string | null;
}

export interface AuthResult {
  user: PublicUser;
  accessToken: string;
  accessTokenExpiresAt: Date;
  /** Raw refresh token: goes into the httpOnly cookie, never the response body. */
  refreshToken: string;
  refreshTokenExpiresAt: Date;
}

const invalidCredentials = () =>
  new AppError(401, 'INVALID_CREDENTIALS', 'Incorrect email or password');
const sessionExpired = () =>
  new AppError(401, 'SESSION_EXPIRED', 'Your session has expired, please log in again');
const sessionEnded = () => AppError.unauthorized('Your session has ended, please log in again');

/**
 * A real argon2id hash to verify against when the email doesn't exist, so a
 * login for an unknown email takes as long as one with a wrong password and
 * response timing doesn't reveal which emails are registered.
 */
let dummyHash: Promise<string> | undefined;
const getDummyHash = () => (dummyHash ??= hashPassword('timing-equaliser-not-a-real-password'));

const earliest = (a: Date, b: Date) => (a.getTime() <= b.getTime() ? a : b);

async function startSession(user: PublicUser, client: ClientContext): Promise<AuthResult> {
  const now = new Date();
  const sessionExpiresAt = new Date(now.getTime() + env.SESSION_MAX_AGE_DAYS * DAY_MS);
  const refreshToken = generateRefreshToken();
  const refreshTokenExpiresAt = earliest(
    new Date(now.getTime() + env.REFRESH_TOKEN_TTL_DAYS * DAY_MS),
    sessionExpiresAt,
  );

  const session = await sessionRepository.createWithRefreshToken({
    userId: user.id,
    expiresAt: sessionExpiresAt,
    userAgent: client.userAgent,
    ipAddress: client.ipAddress,
    refreshTokenHash: hashRefreshToken(refreshToken),
    refreshTokenExpiresAt,
    now,
  });

  const access = await signAccessToken({ userId: user.id, sessionId: session.id }, now);
  return {
    user,
    accessToken: access.token,
    accessTokenExpiresAt: access.expiresAt,
    refreshToken,
    refreshTokenExpiresAt,
  };
}

export const authService = {
  /** Creates the account and logs it in. */
  async register(input: RegisterInput, client: ClientContext): Promise<AuthResult> {
    let user: PublicUser;
    try {
      user = await userRepository.create({
        name: input.name,
        businessName: input.businessName,
        email: input.email,
        timezone: input.timezone,
        passwordHash: await hashPassword(input.password),
      });
    } catch (err) {
      // No pre-check: relying on the unique index also covers two simultaneous sign-ups.
      if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
        throw AppError.conflict('An account with this email already exists');
      }
      throw err;
    }
    return startSession(user, client);
  },

  async login(input: LoginInput, client: ClientContext): Promise<AuthResult> {
    const account = await userRepository.findByEmailWithPasswordHash(input.email);
    const passwordMatches = await verifyPassword(
      account?.passwordHash ?? (await getDummyHash()),
      input.password,
    );
    if (!account || !passwordMatches) throw invalidCredentials();

    const { passwordHash, ...user } = account;
    // Upgrade hashes transparently if the hashing cost has been raised since.
    if (passwordNeedsRehash(passwordHash)) {
      await userRepository.updatePasswordHash(user.id, await hashPassword(input.password));
    }
    await sessionRepository.deleteStaleForUser(user.id, new Date());

    return startSession(user, client);
  },

  /**
   * Exchanges a refresh token for a new access token and a new refresh token.
   * The presented token is invalidated (rotation); presenting it again later
   * revokes the whole session (reuse detection).
   */
  async refresh(refreshToken: string | undefined, client: ClientContext): Promise<AuthResult> {
    if (!refreshToken) throw AppError.unauthorized('No refresh token');

    const now = new Date();
    const record = await sessionRepository.findRefreshTokenByHash(hashRefreshToken(refreshToken));
    if (!record) throw sessionEnded();

    const { session } = record;
    if (session.revokedAt) throw sessionEnded();

    if (record.rotatedAt) {
      if (now.getTime() - record.rotatedAt.getTime() <= REFRESH_REUSE_GRACE_MS) {
        throw refreshConflict();
      }
      await sessionRepository.revoke(session.id, session.userId, 'REFRESH_TOKEN_REUSE', now);
      logger.warn(
        { userId: session.userId, sessionId: session.id, ipAddress: client.ipAddress },
        'Refresh token reuse detected: session revoked',
      );
      throw sessionEnded();
    }

    if (session.expiresAt <= now || record.expiresAt <= now) throw sessionExpired();

    const user = await userRepository.findById(session.userId);
    if (!user) throw sessionEnded();

    const newRefreshToken = generateRefreshToken();
    const newRefreshTokenExpiresAt = earliest(
      new Date(now.getTime() + env.REFRESH_TOKEN_TTL_DAYS * DAY_MS),
      session.expiresAt,
    );

    const outcome = await sessionRepository.rotateRefreshToken({
      tokenId: record.id,
      sessionId: session.id,
      newTokenHash: hashRefreshToken(newRefreshToken),
      newTokenExpiresAt: newRefreshTokenExpiresAt,
      now,
    });
    if (outcome === 'already-rotated') throw refreshConflict();
    if (outcome === 'session-revoked') throw sessionEnded();

    const access = await signAccessToken({ userId: user.id, sessionId: session.id }, now);
    return {
      user,
      accessToken: access.token,
      accessTokenExpiresAt: access.expiresAt,
      refreshToken: newRefreshToken,
      refreshTokenExpiresAt: newRefreshTokenExpiresAt,
    };
  },

  /** Ends the session the refresh token belongs to. Idempotent: unknown tokens are ignored. */
  async logout(refreshToken: string | undefined): Promise<void> {
    if (!refreshToken) return;
    const record = await sessionRepository.findRefreshTokenByHash(hashRefreshToken(refreshToken));
    if (!record) return;
    await sessionRepository.revoke(record.session.id, record.session.userId, 'LOGOUT', new Date());
  },

  async logoutAll(userId: string): Promise<void> {
    await sessionRepository.revokeAllForUser(userId, 'LOGOUT_ALL', new Date());
  },

  async getCurrentUser(userId: string): Promise<PublicUser> {
    const user = await userRepository.findById(userId);
    if (!user) throw sessionEnded();
    return user;
  },

  /** Changes the user's name, business name and/or time zone. */
  async updateProfile(userId: string, input: UpdateProfileInput): Promise<PublicUser> {
    const changes = Object.fromEntries(
      Object.entries(input).filter(([, value]) => value !== undefined),
    ) as { name?: string; businessName?: string; timezone?: string };
    return userRepository.updateProfile(userId, changes);
  },

  /**
   * Changes the password, after checking the current one. Every other session is signed out
   * (a changed password often means the old one was exposed); the session making the change
   * stays signed in. Returns how many sessions were signed out.
   */
  async changePassword(
    userId: string,
    currentSessionId: string,
    input: ChangePasswordInput,
  ): Promise<{ otherSessionsSignedOut: number }> {
    const hash = await userRepository.findPasswordHash(userId);
    if (!hash) throw sessionEnded();
    if (!(await verifyPassword(hash, input.currentPassword))) {
      // A field error (400), not 401: a 401 would read as "your session expired".
      throw AppError.validation(
        [{ path: 'body.currentPassword', message: 'is incorrect' }],
        'Your current password is incorrect',
      );
    }

    await userRepository.updatePasswordHash(userId, await hashPassword(input.newPassword));
    const otherSessionsSignedOut = await sessionRepository.revokeOthersForUser(
      userId,
      currentSessionId,
      'PASSWORD_CHANGED',
      new Date(),
    );
    logger.info({ userId, otherSessionsSignedOut }, 'Password changed');
    return { otherSessionsSignedOut };
  },

  async listSessions(userId: string, currentSessionId: string) {
    const sessions = await sessionRepository.listActive(userId, new Date());
    return sessions.map((session) => ({ ...session, current: session.id === currentSessionId }));
  },

  /** Signs out one of the user's sessions (e.g. a lost phone). 404 if it isn't theirs. */
  async revokeSession(userId: string, sessionId: string): Promise<void> {
    const revoked = await sessionRepository.revoke(
      sessionId,
      userId,
      'REVOKED_BY_USER',
      new Date(),
    );
    if (revoked === 0) throw AppError.notFound('Session');
  },
};

function refreshConflict() {
  return new AppError(
    409,
    'REFRESH_CONFLICT',
    'This refresh token was just used by another request; retry with the latest one',
  );
}
