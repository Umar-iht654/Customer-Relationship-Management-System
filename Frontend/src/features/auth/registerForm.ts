/**
 * The sign-up form: values, validation and the API request. The rules mirror the API's
 * (Backend/src/modules/auth/auth.schemas.ts), which has the final say.
 */
import { ApiError } from '../../api/errors.ts';
import type { RegisterRequest } from '../../api/types.ts';
import { EMAIL_MAX_LENGTH, isValidEmail, normalizeEmail } from '../../lib/email.ts';

export interface RegisterValues {
  name: string;
  businessName: string;
  email: string;
  password: string;
}
export type RegisterField = keyof RegisterValues;
export type RegisterErrors = Partial<Record<RegisterField, string>>;

/**
 * The API's password policy (OWASP / NIST SP 800-63B): length is what matters, so there are
 * no required character types. Long passphrases are encouraged; the cap bounds hashing.
 */
export const PASSWORD_MIN_LENGTH = 15;
export const PASSWORD_MAX_LENGTH = 128;
export const REGISTER_LIMITS = { name: 100, businessName: 150, email: EMAIL_MAX_LENGTH } as const;

export const EMPTY_REGISTER: RegisterValues = {
  name: '',
  businessName: '',
  email: '',
  password: '',
};

export function validateRegisterField(name: RegisterField, raw: string): string | undefined {
  switch (name) {
    case 'name': {
      const value = raw.trim();
      if (!value) return 'Enter your name';
      return value.length > REGISTER_LIMITS.name
        ? `Keep your name to ${REGISTER_LIMITS.name} characters or fewer`
        : undefined;
    }
    case 'businessName': {
      const value = raw.trim();
      if (!value) return 'Enter your business name';
      return value.length > REGISTER_LIMITS.businessName
        ? `Keep the business name to ${REGISTER_LIMITS.businessName} characters or fewer`
        : undefined;
    }
    case 'email': {
      const value = raw.trim();
      if (!value) return 'Enter your email address';
      return isValidEmail(value) ? undefined : 'Enter a valid email address, like name@example.com';
    }
    case 'password':
      // Not trimmed: spaces count, as they do for the API.
      if (!raw) return 'Choose a password';
      if (raw.length < PASSWORD_MIN_LENGTH)
        return `Use at least ${PASSWORD_MIN_LENGTH} characters (${PASSWORD_MIN_LENGTH - raw.length} more)`;
      if (raw.length > PASSWORD_MAX_LENGTH) return `Use ${PASSWORD_MAX_LENGTH} characters or fewer`;
      return undefined;
  }
}

export function validateRegister(values: RegisterValues): RegisterErrors {
  const errors: RegisterErrors = {};
  for (const name of Object.keys(values) as RegisterField[]) {
    const error = validateRegisterField(name, values[name]);
    if (error) errors[name] = error;
  }
  return errors;
}

/**
 * The browser's IANA time zone (e.g. "Europe/London"), which the account will use for its
 * dashboard and dates, or undefined if the browser can't say (the API then uses UTC).
 */
export function detectTimeZone(): string | undefined {
  try {
    const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    if (!zone) return undefined;
    // The API only accepts canonical zone names (not offsets like "+05:00").
    const known =
      typeof Intl.supportedValuesOf === 'function' ? Intl.supportedValuesOf('timeZone') : [];
    return zone === 'UTC' || known.includes(zone) ? zone : undefined;
  } catch {
    return undefined;
  }
}

export function toRegisterRequest(values: RegisterValues, timezone?: string): RegisterRequest {
  return {
    name: values.name.trim(),
    businessName: values.businessName.trim(),
    email: normalizeEmail(values.email),
    password: values.password,
    ...(timezone && { timezone }),
  };
}

/** The API's validation errors for form fields (`details[].path` is the field name). */
export function registerErrorsFromApi(error: unknown): RegisterErrors {
  if (!(error instanceof ApiError) || error.code !== 'VALIDATION_ERROR' || !error.details)
    return {};
  const errors: RegisterErrors = {};
  for (const { path, message } of error.details) {
    if (path in EMPTY_REGISTER) {
      errors[path as RegisterField] ??= message.charAt(0).toUpperCase() + message.slice(1);
    }
  }
  return errors;
}

/** A 409 from sign-up: the email already has an account. */
export const isDuplicateAccount = (error: unknown) =>
  error instanceof ApiError && error.status === 409;
