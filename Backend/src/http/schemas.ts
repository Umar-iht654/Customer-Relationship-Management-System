import { z } from 'zod';

/** Trimmed and lower-cased so `Jane@Example.com ` and `jane@example.com` compare equal. */
export const emailSchema = z
  .string()
  .trim()
  .max(254, { abort: true }) // reject long input before the email pattern runs on it
  .toLowerCase()
  .pipe(z.email('must be a valid email address'))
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

/**
 * A query parameter that takes several values: `?type=A&type=B` or `?type=A,B`.
 * Absent or empty means "no filter".
 */
export function multiValueQuery<T extends z.ZodType>(item: T, description: string) {
  return z
    .preprocess((value) => {
      if (value === undefined || value === '') return undefined;
      const values = (Array.isArray(value) ? value : [value]).flatMap((v) => String(v).split(','));
      return values.map((v) => v.trim()).filter(Boolean);
    }, z.array(item).min(1).optional())
    .meta({
      description: `${description}. Repeat the parameter or comma-separate values.`,
      override: { type: 'string' },
    });
}
