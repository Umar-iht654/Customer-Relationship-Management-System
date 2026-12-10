import { z } from 'zod';

/**
 * Keyset ("cursor") paging over rows ordered by (timestamp, id).
 *
 * The cursor encodes the position of the last row returned. The next page asks for
 * rows strictly after that position, so rows added or removed elsewhere never cause
 * duplicates or gaps (which page-number paging can't avoid), and each page is an
 * index range scan however deep the user scrolls. The cursor is opaque to clients.
 */
export interface CursorPosition {
  at: Date;
  id: string;
}

const positionSchema = z.object({ at: z.iso.datetime(), id: z.uuid() });

export function encodeCursor({ at, id }: CursorPosition): string {
  return Buffer.from(JSON.stringify({ at: at.toISOString(), id })).toString('base64url');
}

/** `?cursor=` query parameter: decodes to a position, or fails validation (400). */
export const cursorQuerySchema = z
  .string()
  .max(200)
  .transform((value, ctx): CursorPosition => {
    try {
      const parsed = positionSchema.parse(
        JSON.parse(Buffer.from(value, 'base64url').toString('utf8')),
      );
      return { at: new Date(parsed.at), id: parsed.id };
    } catch {
      ctx.addIssue({ code: 'custom', message: 'is not a valid cursor' });
      return z.NEVER;
    }
  })
  .optional()
  .meta({
    description:
      'Opaque `nextCursor` from the previous page. Use it with the same filters and order.',
    override: { type: 'string' },
  });

export const cursorMetaSchema = z
  .object({
    limit: z.number().int(),
    hasMore: z.boolean(),
    nextCursor: z.string().nullable().meta({ description: 'Pass as `cursor` for the next page' }),
  })
  .meta({ id: 'CursorMeta' });
