import { z } from 'zod';
import { cursorQuerySchema } from '../../http/cursor.js';

/** Long enough for meeting notes or a pasted email; stored as `text`, capped here. */
export const NOTE_MAX_LENGTH = 10_000;

/**
 * Note text. Multiline: inner line breaks and spacing are kept as typed; Windows line endings
 * become `\n`, and leading/trailing blank space is trimmed.
 */
const contentSchema = z
  .string()
  .transform((value) => value.replace(/\r\n?/g, '\n').trim())
  .pipe(
    z
      .string()
      .min(1, 'cannot be empty')
      .max(NOTE_MAX_LENGTH, `must be at most ${NOTE_MAX_LENGTH} characters`),
  )
  .meta({
    description: `The note, up to ${NOTE_MAX_LENGTH} characters. Line breaks are kept.`,
    example: 'Prefers calls after 2pm.\nDecision maker: Sarah (finance).',
    override: { type: 'string', minLength: 1, maxLength: NOTE_MAX_LENGTH },
  });

// ---------------------------------------------------------------------------
// Requests
// ---------------------------------------------------------------------------

export const customerIdParamsSchema = z.object({
  customerId: z.uuid().meta({ param: { description: 'Customer id' } }),
});

export const createNoteBodySchema = z
  .object({ content: contentSchema })
  .meta({ id: 'CreateNoteRequest' });

export const updateNoteBodySchema = z
  .object({ content: contentSchema })
  .meta({ id: 'UpdateNoteRequest' });

export type NoteInput = z.output<typeof createNoteBodySchema>;

export const noteListQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(20),
  cursor: cursorQuerySchema,
});

export type NoteListQuery = z.output<typeof noteListQuerySchema>;

// ---------------------------------------------------------------------------
// Responses (documentation)
// ---------------------------------------------------------------------------

export const noteSchema = z
  .object({
    id: z.uuid(),
    customerId: z.uuid(),
    content: z.string(),
    createdAt: z.iso.datetime(),
    updatedAt: z.iso.datetime(),
    editedAt: z.iso
      .datetime()
      .nullable()
      .meta({ description: 'When the content was last changed; `null` if never edited' }),
  })
  .meta({ id: 'Note' });
