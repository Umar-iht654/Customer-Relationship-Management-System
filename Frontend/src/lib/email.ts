/** The API's maximum email length (RFC 5321). */
export const EMAIL_MAX_LENGTH = 254;

/** Emails are stored trimmed and lower-cased; compare and search them the same way. */
export const normalizeEmail = (email: string) => email.trim().toLowerCase();

// One "@", something before it, and a dot-separated domain ending in 2+ letters.
// Looser than the API's check, which has the final say.
const EMAIL_PATTERN = /^[^\s@]+@[^\s@.]+(\.[^\s@.]+)*\.[a-z]{2,}$/i;

export const isValidEmail = (email: string) =>
  email.length <= EMAIL_MAX_LENGTH && EMAIL_PATTERN.test(email);
