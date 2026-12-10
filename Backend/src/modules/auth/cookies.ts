import type { CookieOptions, Request, Response } from 'express';
import { env } from '../../config/env.js';

export const REFRESH_COOKIE_NAME = 'crm_refresh_token';

/**
 * httpOnly: JavaScript (and so XSS) can't read it.
 * path: only sent to /api/v1/auth, not with every API request.
 * sameSite/secure: from config (see .env.example).
 */
const baseOptions = (): CookieOptions => ({
  httpOnly: true,
  secure: env.COOKIE_SECURE,
  sameSite: env.COOKIE_SAME_SITE,
  path: '/api/v1/auth',
});

export function setRefreshCookie(res: Response, token: string, expiresAt: Date): void {
  res.cookie(REFRESH_COOKIE_NAME, token, { ...baseOptions(), expires: expiresAt });
}

export function clearRefreshCookie(res: Response): void {
  res.clearCookie(REFRESH_COOKIE_NAME, baseOptions());
}

export function readRefreshCookie(req: Request): string | undefined {
  const cookies = req.cookies as Record<string, unknown> | undefined;
  const value = cookies?.[REFRESH_COOKIE_NAME];
  // Our tokens are 43 base64url characters; reject anything else before hashing.
  return typeof value === 'string' && /^[\w-]{20,128}$/.test(value) ? value : undefined;
}
