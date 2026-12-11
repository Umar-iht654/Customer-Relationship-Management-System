import type { Request, Response } from 'express';
import { AppError } from '../../errors/AppError.js';
import { created, noContent, ok } from '../../http/respond.js';
import { handler } from '../../http/validation.js';
import { requireAuth } from '../../middleware/authenticate.js';
import {
  changePasswordBodySchema,
  loginBodySchema,
  registerBodySchema,
  sessionIdParamsSchema,
  updateProfileBodySchema,
} from './auth.schemas.js';
import { type AuthResult, authService, type ClientContext } from './auth.service.js';
import { clearRefreshCookie, readRefreshCookie, setRefreshCookie } from './cookies.js';

function clientContext(req: Request): ClientContext {
  return {
    userAgent: req.get('user-agent')?.slice(0, 512) ?? null,
    ipAddress: req.ip?.slice(0, 45) ?? null,
  };
}

/** Puts the refresh token in its cookie and returns everything else in the body. */
function sendAuthResult(res: Response, result: AuthResult, status: 200 | 201) {
  setRefreshCookie(res, result.refreshToken, result.refreshTokenExpiresAt);
  const body = {
    user: result.user,
    accessToken: result.accessToken,
    accessTokenExpiresAt: result.accessTokenExpiresAt,
  };
  if (status === 201) created(res, body);
  else ok(res, body);
}

export const register = handler({ body: registerBodySchema }, async ({ body }, req, res) => {
  sendAuthResult(res, await authService.register(body, clientContext(req)), 201);
});

export const login = handler({ body: loginBodySchema }, async ({ body }, req, res) => {
  sendAuthResult(res, await authService.login(body, clientContext(req)), 200);
});

export const refresh = handler({}, async (_input, req, res) => {
  try {
    sendAuthResult(res, await authService.refresh(readRefreshCookie(req), clientContext(req)), 200);
  } catch (err) {
    // A dead refresh token is useless to the browser: clear it. A conflict means
    // the cookie was just replaced by a winning request, so leave that one alone.
    if (!(err instanceof AppError && err.code === 'REFRESH_CONFLICT')) clearRefreshCookie(res);
    throw err;
  }
});

export const logout = handler({}, async (_input, req, res) => {
  await authService.logout(readRefreshCookie(req));
  clearRefreshCookie(res);
  noContent(res);
});

export const logoutAll = handler({}, async (_input, req, res) => {
  await authService.logoutAll(requireAuth(req).userId);
  clearRefreshCookie(res);
  noContent(res);
});

export const me = handler({}, async (_input, req, res) => {
  ok(res, await authService.getCurrentUser(requireAuth(req).userId));
});

export const updateProfile = handler(
  { body: updateProfileBodySchema },
  async ({ body }, req, res) => {
    ok(res, await authService.updateProfile(requireAuth(req).userId, body));
  },
);

export const changePassword = handler(
  { body: changePasswordBodySchema },
  async ({ body }, req, res) => {
    const { userId, sessionId } = requireAuth(req);
    try {
      ok(res, await authService.changePassword(userId, sessionId, body));
    } catch (err) {
      // Tells the rate limiter this was a wrong guess at the current password.
      if (err instanceof AppError && err.details?.some((d) => d.path === 'body.currentPassword')) {
        res.locals.wrongCurrentPassword = true;
      }
      throw err;
    }
  },
);

export const listSessions = handler({}, async (_input, req, res) => {
  const { userId, sessionId } = requireAuth(req);
  ok(res, await authService.listSessions(userId, sessionId));
});

export const revokeSession = handler(
  { params: sessionIdParamsSchema },
  async ({ params }, req, res) => {
    await authService.revokeSession(requireAuth(req).userId, params.sessionId);
    noContent(res);
  },
);
