import { config } from 'dotenv';
import { z } from 'zod';

// Loads `.env` if present. Never overrides variables that are already set, so
// the test runner, CI and hosting platforms take precedence.
config({ quiet: true });

const PLACEHOLDER_SECRET = /change[-_]?me/i;

const envSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.coerce.number().int().min(0).max(65_535).default(5000),
    DATABASE_URL: z.url({ protocol: /^postgres(ql)?$/, error: 'must be a postgresql:// URL' }),
    CORS_ORIGINS: z
      .string()
      .default('http://localhost:5173')
      .transform((value) =>
        value
          .split(',')
          .map((origin) => origin.trim())
          .filter(Boolean),
      )
      .pipe(
        z
          .array(
            z
              .url()
              // Zod runs this even when the URL check failed, so it must not assume a valid URL.
              .refine((value) => {
                if (!URL.canParse(value)) return true; // already reported by .url()
                const url = new URL(value);
                return url.pathname === '/' && !url.search && !url.hash;
              }, 'must be an origin such as https://app.example.com (no path)')
              // Browsers send Origin without a trailing slash; normalise so entries match.
              .transform((value) => new URL(value).origin),
          )
          .min(1),
      ),
    LOG_LEVEL: z
      .enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent'])
      .default('info'),
    TRUST_PROXY: z.coerce.number().int().min(0).default(0),

    // --- Authentication -----------------------------------------------------
    /** HMAC key for access-token JWTs. Generate with `npm run secret`. */
    JWT_ACCESS_SECRET: z.string().min(32, 'must be at least 32 characters'),
    /** Access-token lifetime. Short, because a stolen one can't be revoked early by the client. */
    ACCESS_TOKEN_TTL_SECONDS: z.coerce.number().int().min(60).max(3600).default(900),
    /** Idle timeout: a session unused for this long can no longer be refreshed. */
    REFRESH_TOKEN_TTL_DAYS: z.coerce.number().int().min(1).max(90).default(7),
    /** Absolute session lifetime, however often it is refreshed. */
    SESSION_MAX_AGE_DAYS: z.coerce.number().int().min(1).max(365).default(30),
    /** Send the refresh cookie over HTTPS only. Defaults to true in production. */
    COOKIE_SECURE: z.stringbool().optional(),
    /** `lax` works when the frontend and API share a site; `none` is needed across sites. */
    COOKIE_SAME_SITE: z.enum(['lax', 'strict', 'none']).default('lax'),
  })
  .transform((env) => ({
    ...env,
    COOKIE_SECURE: env.COOKIE_SECURE ?? env.NODE_ENV === 'production',
  }))
  .superRefine((env, ctx) => {
    const issue = (path: string, message: string) =>
      ctx.addIssue({ code: 'custom', path: [path], message });

    if (env.REFRESH_TOKEN_TTL_DAYS > env.SESSION_MAX_AGE_DAYS) {
      issue('REFRESH_TOKEN_TTL_DAYS', 'must not be longer than SESSION_MAX_AGE_DAYS');
    }
    if (env.COOKIE_SAME_SITE === 'none' && !env.COOKIE_SECURE) {
      issue('COOKIE_SECURE', 'must be true when COOKIE_SAME_SITE is "none"');
    }
    if (env.NODE_ENV === 'production') {
      if (!env.COOKIE_SECURE) issue('COOKIE_SECURE', 'must be true in production');
      if (PLACEHOLDER_SECRET.test(env.JWT_ACCESS_SECRET)) {
        issue('JWT_ACCESS_SECRET', 'is still the example placeholder');
      }
    }
  });

export type Env = z.infer<typeof envSchema>;

/** Validates raw environment variables. Throws a readable error listing every problem. */
export function parseEnv(source: NodeJS.ProcessEnv): Env {
  const result = envSchema.safeParse(source);
  if (!result.success) {
    throw new Error(`Invalid environment configuration:\n${z.prettifyError(result.error)}`);
  }
  return result.data;
}

export const env: Env = parseEnv(process.env);
