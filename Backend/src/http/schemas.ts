import { z } from 'zod';

/** Trimmed and lower-cased so `Jane@Example.com ` and `jane@example.com` compare equal. */
export const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .pipe(z.email('must be a valid email address').max(254))
  .meta({ example: 'jane@example.com' });

/** `:id` route parameter. */
export const idParamsSchema = z.object({
  id: z.uuid().meta({ param: { description: 'Resource id' } }),
});

/** Treats `""` (what HTML forms send for an empty field) as "no value". */
export const emptyToNull = (value: unknown) =>
  typeof value === 'string' && value.trim() === '' ? null : value;

/**
 * Escapes LIKE/ILIKE wildcards so user input is matched literally.
 * Prisma's `contains` does not do this: without it, searching for `%` or `_`
 * would match every row.
 */
export function escapeLikePattern(value: string): string {
  return value.replace(/[\\%_]/g, (char) => `\\${char}`);
}
