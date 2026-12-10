import { rateLimit } from 'express-rate-limit';
import { AppError } from '../errors/AppError.js';

interface RateLimitOptions {
  windowMs: number;
  limit: number;
  message?: string;
}

/**
 * Per-IP rate limiter that answers in the standard error format.
 * Uses in-memory storage: fine for one instance. Switch to a shared store
 * (e.g. Redis) before running several API instances.
 */
export function createRateLimiter({
  windowMs,
  limit,
  message = 'Too many requests, please try again later',
}: RateLimitOptions) {
  return rateLimit({
    windowMs,
    limit,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    handler: (_req, _res, next) => next(new AppError(429, 'RATE_LIMITED', message)),
  });
}
