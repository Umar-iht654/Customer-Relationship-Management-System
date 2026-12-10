import type { Request, RequestHandler } from 'express';
import { AppError } from '../errors/AppError.js';
import { sessionRepository } from '../modules/auth/session.repository.js';
import { verifyAccessToken } from '../modules/auth/tokens.js';

export interface AuthContext {
  userId: string;
  sessionId: string;
}

declare module 'express-serve-static-core' {
  interface Request {
    /** Set by `authenticate` on protected routes. Read it with `requireAuth(req)`. */
    auth?: AuthContext;
  }
}

/**
 * Protects a route: requires `Authorization: Bearer <access token>`.
 *
 * Besides checking the JWT, it confirms the token's session is still active, so
 * logging out, "log out everywhere" and reuse detection take effect immediately
 * rather than when the access token happens to expire. It's one primary-key lookup.
 */
export const authenticate: RequestHandler = async (req, _res, next) => {
  const header = req.headers.authorization;
  const match = header?.match(/^Bearer ([\w-]+\.[\w-]+\.[\w-]+)$/);
  if (!match?.[1]) throw AppError.unauthorized('Missing or malformed Authorization header');

  const claims = await verifyAccessToken(match[1]);
  if (!(await sessionRepository.isActive(claims.sessionId, claims.userId, new Date()))) {
    throw AppError.unauthorized('Your session has ended, please log in again');
  }

  req.auth = claims;
  next();
};

/** The authenticated user. Throws if used on a route without `authenticate`. */
export function requireAuth(req: Request): AuthContext {
  if (!req.auth) throw AppError.unauthorized();
  return req.auth;
}
