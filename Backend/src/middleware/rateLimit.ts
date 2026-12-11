import type { Request, Response } from 'express';
import { ipKeyGenerator, rateLimit } from 'express-rate-limit';
import { AppError } from '../errors/AppError.js';

interface RateLimitOptions {
  windowMs: number;
  limit: number;
  message?: string;
  /** Only count failed requests (status >= 400), e.g. failed logins. */
  skipSuccessfulRequests?: boolean;
  /** Bucket requests by something other than client IP, e.g. the target account. */
  keyGenerator?: (req: Request) => string;
  /**
   * With `skipSuccessfulRequests`, which responses count as successful (not counted).
   * Defaults to status < 400.
   */
  requestWasSuccessful?: (req: Request, res: Response) => boolean;
}

/** Client IP, with IPv6 addresses grouped by /56 so one host can't rotate through addresses. */
export const clientIpKey = (req: Request): string => ipKeyGenerator(req.ip ?? 'unknown');

/**
 * Rate limiter that answers in the standard error format.
 * Uses in-memory storage: fine for one instance. Switch to a shared store
 * (e.g. Redis) before running several API instances.
 */
export function createRateLimiter({
  windowMs,
  limit,
  message = 'Too many requests, please try again later',
  skipSuccessfulRequests = false,
  keyGenerator = clientIpKey,
  requestWasSuccessful,
}: RateLimitOptions) {
  return rateLimit({
    windowMs,
    limit,
    skipSuccessfulRequests,
    keyGenerator,
    ...(requestWasSuccessful && { requestWasSuccessful }),
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    handler: (_req, _res, next) => next(new AppError(429, 'RATE_LIMITED', message)),
  });
}
