import { z } from 'zod';
import { emailSchema } from '../../http/schemas.js';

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

/**
 * Canonical IANA zone names (e.g. `Europe/London`) plus `UTC`. Fixed offsets such as
 * `+05:00` are deliberately rejected: Intl accepts them, but PostgreSQL reads text
 * offsets with the sign reversed (POSIX style), which would shift that user's dashboard
 * by twice the offset. All of these names exist in PostgreSQL's time zone data (checked
 * against Postgres 18: 0 of 418 missing).
 */
const KNOWN_TIME_ZONES = new Set([...Intl.supportedValuesOf('timeZone'), 'UTC']);

/** Case-insensitive input; stores the canonical name (`europe/london` → `Europe/London`). */
const timezoneSchema = z
  .string()
  .max(64, { abort: true })
  .transform((value, ctx) => {
    let canonical: string | undefined;
    try {
      canonical = new Intl.DateTimeFormat('en-GB', { timeZone: value }).resolvedOptions().timeZone;
    } catch {
      canonical = undefined;
    }
    if (!canonical || !KNOWN_TIME_ZONES.has(canonical)) {
      ctx.addIssue({
        code: 'custom',
        message: 'must be an IANA time zone name, e.g. Europe/London',
      });
      return z.NEVER;
    }
    return canonical;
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
