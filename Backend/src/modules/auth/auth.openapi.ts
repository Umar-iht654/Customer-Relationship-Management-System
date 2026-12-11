import type { ZodOpenApiPathsObject } from 'zod-openapi';
import { z } from 'zod';
import { bearerAuth, dataEnvelope, errors } from '../../docs/common.js';
import {
  authResultSchema,
  loginBodySchema,
  registerBodySchema,
  sessionIdParamsSchema,
  sessionSchema,
  userSchema,
  changePasswordBodySchema,
  passwordChangedSchema,
  updateProfileBodySchema,
} from './auth.schemas.js';

const json = <T extends z.ZodType>(schema: T) => ({ 'application/json': { schema } });

const setsRefreshCookie = {
  'Set-Cookie': {
    description: 'crm_refresh_token: httpOnly refresh token, Path=/api/v1/auth',
    schema: { type: 'string' as const },
  },
};
const authResult = (description: string) => ({
  description,
  headers: setsRefreshCookie,
  content: json(dataEnvelope(authResultSchema)),
});

const cookieAuthNote =
  'Authenticated by the `crm_refresh_token` cookie. Browser requests from origins not in ' +
  'CORS_ORIGINS are rejected (`FORBIDDEN`).';

export const authPaths: ZodOpenApiPathsObject = {
  '/auth/register': {
    post: {
      tags: ['Auth'],
      summary: 'Create an account and log in',
      requestBody: { content: json(registerBodySchema) },
      responses: {
        '201': authResult('Account created and logged in'),
        '400': errors.validation,
        '409': errors.conflict,
        '429': errors.rateLimited,
      },
    },
  },
  '/auth/login': {
    post: {
      tags: ['Auth'],
      summary: 'Log in with email and password',
      description:
        'Failed attempts are limited per IP and per account. Wrong email and wrong password ' +
        'return the same `INVALID_CREDENTIALS` error.',
      requestBody: { content: json(loginBodySchema) },
      responses: {
        '200': authResult('Logged in'),
        '400': errors.validation,
        '401': {
          ...errors.unauthorized,
          description: 'Wrong email or password (`INVALID_CREDENTIALS`)',
        },
        '429': errors.rateLimited,
      },
    },
  },
  '/auth/refresh': {
    post: {
      tags: ['Auth'],
      summary: 'Get a new access token',
      description:
        `${cookieAuthNote} Rotates the refresh token: the cookie is replaced and the old token ` +
        'stops working. Re-using an old token revokes the whole session.',
      responses: {
        '200': authResult('New access token and rotated refresh cookie'),
        '401': {
          ...errors.unauthorized,
          description:
            'No valid session (`UNAUTHORIZED`) or session expired (`SESSION_EXPIRED`): log in again',
        },
        '403': errors.forbidden,
        '409': {
          ...errors.conflict,
          description:
            'Token was just rotated by a parallel request (`REFRESH_CONFLICT`): retry once',
        },
        '429': errors.rateLimited,
      },
    },
  },
  '/auth/logout': {
    post: {
      tags: ['Auth'],
      summary: 'Log out of this session',
      description: `${cookieAuthNote} Always succeeds and clears the cookie.`,
      responses: { '204': { description: 'Logged out' }, '403': errors.forbidden },
    },
  },
  '/auth/logout-all': {
    post: {
      tags: ['Auth'],
      summary: 'Log out of every session on every device',
      security: bearerAuth,
      responses: { '204': { description: 'All sessions revoked' }, '401': errors.unauthorized },
    },
  },
  '/auth/me': {
    get: {
      tags: ['Auth'],
      summary: 'The logged-in user',
      security: bearerAuth,
      responses: {
        '200': { description: 'Current user', content: json(dataEnvelope(userSchema)) },
        '401': errors.unauthorized,
      },
    },
    patch: {
      tags: ['Auth'],
      summary: "Update the user's name, business name or time zone",
      description:
        'Send only the fields to change. The time zone must be an IANA name (`Europe/London`); ' +
        "it sets how dates are shown and the dashboard's day boundaries. Email can't be " +
        'changed here.',
      security: bearerAuth,
      requestBody: { content: json(updateProfileBodySchema) },
      responses: {
        '200': { description: 'Updated user', content: json(dataEnvelope(userSchema)) },
        '400': errors.validation,
        '401': errors.unauthorized,
        '429': errors.rateLimited,
      },
    },
  },
  '/auth/password': {
    post: {
      tags: ['Auth'],
      summary: 'Change the password',
      description:
        'Requires the current password. The new one must meet the password policy and differ ' +
        "from the current one. Signs out the user's other sessions; this one stays signed in. " +
        'A wrong current password is a `400 VALIDATION_ERROR` on `body.currentPassword` (not ' +
        "a 401, which would mean the session itself isn't valid). Failed attempts are " +
        'rate-limited per account.',
      security: bearerAuth,
      requestBody: { content: json(changePasswordBodySchema) },
      responses: {
        '200': {
          description: 'Changed',
          content: json(dataEnvelope(passwordChangedSchema)),
        },
        '400': errors.validation,
        '401': errors.unauthorized,
        '429': errors.rateLimited,
      },
    },
  },
  '/auth/sessions': {
    get: {
      tags: ['Auth'],
      summary: "List the user's active sessions",
      security: bearerAuth,
      responses: {
        '200': {
          description: 'Active sessions, most recently used first',
          content: json(dataEnvelope(z.array(sessionSchema))),
        },
        '401': errors.unauthorized,
      },
    },
  },
  '/auth/sessions/{sessionId}': {
    delete: {
      tags: ['Auth'],
      summary: 'Log out a specific session',
      security: bearerAuth,
      requestParams: { path: sessionIdParamsSchema },
      responses: {
        '204': { description: 'Session revoked' },
        '401': errors.unauthorized,
        '404': errors.notFound,
      },
    },
  },
};
