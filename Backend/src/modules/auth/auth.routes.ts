import { type Request, Router } from 'express';
import { authenticate } from '../../middleware/authenticate.js';
import { clientIpKey, createRateLimiter } from '../../middleware/rateLimit.js';
import { requireTrustedOrigin } from '../../middleware/trustedOrigin.js';
import * as authController from './auth.controller.js';

const MINUTE = 60 * 1000;

/** Failed logins are counted per target account as well as per IP, to slow password guessing. */
function loginAccountKey(req: Request): string {
  const body = req.body as { email?: unknown } | undefined;
  return typeof body?.email === 'string'
    ? `account:${body.email.trim().toLowerCase()}`
    : `ip:${clientIpKey(req)}`;
}

/** For routes behind `authenticate`: one bucket per signed-in user. */
const userKey = (req: Request) => `user:${req.auth?.userId ?? clientIpKey(req)}`;

/**
 * A factory (not a module-level router) so each app instance gets its own
 * rate-limit counters, which keeps tests independent of each other.
 */
export function createAuthRouter(): Router {
  const router = Router();

  // Responses carry tokens: never let a browser or proxy cache them.
  router.use((_req, res, next) => {
    res.set('Cache-Control', 'no-store');
    next();
  });

  const registerLimiter = createRateLimiter({
    windowMs: 60 * MINUTE,
    limit: 5,
    message: 'Too many sign-ups from this network, please try again later',
  });
  const loginIpLimiter = createRateLimiter({
    windowMs: 15 * MINUTE,
    limit: 20,
    skipSuccessfulRequests: true,
    message: 'Too many failed login attempts, please try again later',
  });
  const loginAccountLimiter = createRateLimiter({
    windowMs: 15 * MINUTE,
    limit: 10,
    skipSuccessfulRequests: true,
    keyGenerator: loginAccountKey,
    message: 'Too many failed login attempts for this account, please try again later',
  });
  const refreshLimiter = createRateLimiter({ windowMs: 15 * MINUTE, limit: 60 });
  // Guessing the current password from a stolen (still signed-in) session: few tries per
  // account. Only wrong current passwords count (flagged by the controller), not mistakes
  // with the new password such as one that's too short.
  const passwordChangeLimiter = createRateLimiter({
    windowMs: 15 * MINUTE,
    limit: 5,
    skipSuccessfulRequests: true,
    requestWasSuccessful: (_req, res) => res.locals.wrongCurrentPassword !== true,
    keyGenerator: userKey,
    message: 'Too many incorrect password attempts, please try again later',
  });
  // Per account, so people sharing a network don't share the allowance.
  const profileLimiter = createRateLimiter({
    windowMs: 15 * MINUTE,
    limit: 30,
    keyGenerator: userKey,
  });

  router.post('/register', registerLimiter, authController.register);
  router.post('/login', loginIpLimiter, loginAccountLimiter, authController.login);
  router.post('/refresh', requireTrustedOrigin, refreshLimiter, authController.refresh);
  router.post('/logout', requireTrustedOrigin, authController.logout);
  router.post('/logout-all', authenticate, authController.logoutAll);
  router.get('/me', authenticate, authController.me);
  router.patch('/me', authenticate, profileLimiter, authController.updateProfile);
  router.post('/password', authenticate, passwordChangeLimiter, authController.changePassword);
  router.get('/sessions', authenticate, authController.listSessions);
  router.delete('/sessions/:sessionId', authenticate, authController.revokeSession);

  return router;
}
