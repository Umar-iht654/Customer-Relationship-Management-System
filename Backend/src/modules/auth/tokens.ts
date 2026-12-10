import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { errors, jwtVerify, SignJWT } from 'jose';
import { z } from 'zod';
import { env } from '../../config/env.js';
import { AppError } from '../../errors/AppError.js';

// Access tokens are short-lived JWTs signed with HS256. Every verification pins
// the algorithm, issuer, audience and token type, so a token minted for another
// purpose (or with `alg: none`) is rejected.
const ALGORITHM = 'HS256';
const ISSUER = 'crm-api';
const AUDIENCE = 'crm-api';
const TOKEN_TYPE = 'at+jwt'; // RFC 9068 access-token type

const signingKey = new TextEncoder().encode(env.JWT_ACCESS_SECRET);

export interface AccessTokenClaims {
  userId: string;
  sessionId: string;
}

const claimsSchema = z.object({ sub: z.uuid(), sid: z.uuid() });

export async function signAccessToken(
  { userId, sessionId }: AccessTokenClaims,
  now = new Date(),
): Promise<{ token: string; expiresAt: Date }> {
  const issuedAt = Math.floor(now.getTime() / 1000);
  const expiresAt = issuedAt + env.ACCESS_TOKEN_TTL_SECONDS;

  const token = await new SignJWT({ sid: sessionId })
    .setProtectedHeader({ alg: ALGORITHM, typ: TOKEN_TYPE })
    .setSubject(userId)
    .setIssuer(ISSUER)
    .setAudience(AUDIENCE)
    .setIssuedAt(issuedAt)
    .setExpirationTime(expiresAt)
    .setJti(randomUUID())
    .sign(signingKey);

  return { token, expiresAt: new Date(expiresAt * 1000) };
}

/** Verifies signature and claims. Throws TOKEN_EXPIRED (refreshable) or UNAUTHORIZED. */
export async function verifyAccessToken(token: string): Promise<AccessTokenClaims> {
  try {
    const { payload } = await jwtVerify(token, signingKey, {
      algorithms: [ALGORITHM],
      issuer: ISSUER,
      audience: AUDIENCE,
      typ: TOKEN_TYPE,
      requiredClaims: ['sub', 'sid', 'iat', 'exp'],
    });
    const claims = claimsSchema.parse(payload);
    return { userId: claims.sub, sessionId: claims.sid };
  } catch (err) {
    if (err instanceof errors.JWTExpired) {
      throw new AppError(401, 'TOKEN_EXPIRED', 'Access token has expired');
    }
    throw AppError.unauthorized('Invalid access token');
  }
}

/** 256 bits of randomness, URL-safe. Opaque: it means nothing without the database. */
export function generateRefreshToken(): string {
  return randomBytes(32).toString('base64url');
}

/**
 * Refresh tokens are stored as SHA-256 hashes. A fast hash is fine here (unlike
 * passwords) because the token is already high-entropy random data.
 */
export function hashRefreshToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}
