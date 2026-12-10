import { z } from 'zod';

// ---------------------------------------------------------------------------
// Request schemas
// ---------------------------------------------------------------------------

/**
 * Password policy, following OWASP / NIST guidance: length matters most, so no
 * forced character classes. 15 is NIST SP 800-63B's minimum for password-only
 * (single-factor) logins. The 128 cap bounds hashing work.
 */
export const PASSWORD_MIN_LENGTH = 15;
export const PASSWORD_MAX_LENGTH = 128;

/** Trimmed and lower-cased so `Jane@Example.com ` and `jane@example.com` are the same account. */
export const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .pipe(z.email('must be a valid email address').max(254))
  .meta({ example: 'jane@example.com' });

/** Accepts any IANA zone the runtime knows (case-insensitive) and stores its canonical name. */
const timezoneSchema = z
  .string()
  .max(64)
  .transform((value, ctx) => {
    try {
      return new Intl.DateTimeFormat('en-GB', { timeZone: value }).resolvedOptions().timeZone;
    } catch {
      ctx.addIssue({
        code: 'custom',
        message: 'must be a valid IANA time zone, e.g. Europe/London',
      });
      return z.NEVER;
    }
  })
  .meta({ example: 'Europe/London' });

export const registerBodySchema = z
  .object({
    name: z.string().trim().min(1).max(100).meta({ example: 'Jane Doe' }),
    businessName: z.string().trim().min(1).max(150).meta({ example: 'Doe Consulting' }),
    email: emailSchema,
    password: z
      .string()
      .min(PASSWORD_MIN_LENGTH, `must be at least ${PASSWORD_MIN_LENGTH} characters`)
      .max(PASSWORD_MAX_LENGTH, `must be at most ${PASSWORD_MAX_LENGTH} characters`)
      .meta({ example: 'correct horse battery staple' }),
    timezone: timezoneSchema.optional().default('UTC'),
  })
  .meta({ id: 'RegisterRequest' });

export type RegisterInput = z.output<typeof registerBodySchema>;

/** Login doesn't apply the password policy: older accounts may predate it. */
export const loginBodySchema = z
  .object({
    email: emailSchema,
    password: z.string().min(1).max(PASSWORD_MAX_LENGTH),
  })
  .meta({ id: 'LoginRequest' });

export type LoginInput = z.output<typeof loginBodySchema>;

export const sessionIdParamsSchema = z.object({
  sessionId: z.uuid().meta({ param: { description: 'Session id' } }),
});

// ---------------------------------------------------------------------------
// Response schemas (documentation and type reference)
// ---------------------------------------------------------------------------

export const userSchema = z
  .object({
    id: z.uuid(),
    name: z.string(),
    businessName: z.string(),
    email: z.email(),
    timezone: z.string(),
    createdAt: z.iso.datetime(),
  })
  .meta({ id: 'User' });

export const authResultSchema = z
  .object({
    user: userSchema,
    accessToken: z.string().meta({ description: 'Send as `Authorization: Bearer <token>`' }),
    accessTokenExpiresAt: z.iso.datetime(),
  })
  .meta({
    id: 'AuthResult',
    description:
      'The refresh token is never in the body: it is set as an httpOnly cookie scoped to /api/v1/auth.',
  });

export const sessionSchema = z
  .object({
    id: z.uuid(),
    createdAt: z.iso.datetime(),
    lastUsedAt: z.iso.datetime(),
    expiresAt: z.iso.datetime().meta({ description: 'Absolute expiry of the session' }),
    userAgent: z.string().nullable(),
    ipAddress: z.string().nullable(),
    current: z.boolean().meta({ description: 'True for the session making this request' }),
  })
  .meta({ id: 'Session' });
