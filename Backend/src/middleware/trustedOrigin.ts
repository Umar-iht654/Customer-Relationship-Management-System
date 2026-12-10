import type { RequestHandler } from 'express';
import { env } from '../config/env.js';
import { AppError } from '../errors/AppError.js';

/**
 * CSRF protection for endpoints authenticated by cookie (refresh, logout).
 *
 * Browsers always send `Origin` on cross-origin POSTs, so a request from a page
 * on another site carries that site's origin and is rejected here. Requests
 * without an Origin header don't come from a cross-site page (e.g. curl, tests).
 * This backs up SameSite cookies, which don't help when COOKIE_SAME_SITE=none.
 */
export const requireTrustedOrigin: RequestHandler = (req, _res, next) => {
  const origin = req.headers.origin;
  if (origin !== undefined && !env.CORS_ORIGINS.includes(origin)) {
    throw AppError.forbidden('Request origin is not allowed');
  }
  next();
};
