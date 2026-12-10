import { z } from 'zod';
import { ContactType } from '../../generated/prisma/client.js';
import { cursorQuerySchema } from '../../http/cursor.js';
import { emptyToNull, multiValueQuery } from '../../http/schemas.js';

/** Recording an interaction "now" from a device whose clock runs slightly fast is fine. */
const CLOCK_SKEW_MS = 5 * 60 * 1000;
const EARLIEST = new Date('1900-01-01T00:00:00Z');

const typeSchema = z.enum(ContactType).meta({ description: 'Kind of interaction' });

const summarySchema = z
  .string()
  .trim()
  .min(1)
  .max(2000)
  .meta({ example: 'Discussed the website redesign; they want a quote by Friday' });

const outcomeSchema = z
  .preprocess(emptyToNull, z.string().trim().max(1000).nullable())
  .optional()
  .meta({ example: 'Sending proposal' });

/**
 * When the interaction happened (not when it was logged). ISO 8601 with a time zone,
 * e.g. `2026-12-10T14:30:00Z` or `2026-12-10T14:30:00+01:00`. Can't be in the future:
 * upcoming contact belongs in reminders.
 */
const contactDateSchema = z.iso
  .datetime({ offset: true })
  .transform((value) => new Date(value))
  .refine((date) => date.getTime() <= Date.now() + CLOCK_SKEW_MS, 'cannot be in the future')
  .refine((date) => date >= EARLIEST, 'must be after 1900')
  .meta({ example: '2026-12-10T14:30:00Z' });

// ---------------------------------------------------------------------------
// Requests
// ---------------------------------------------------------------------------

export const customerIdParamsSchema = z.object({
  customerId: z.uuid().meta({ param: { description: 'Customer id' } }),
});

export const createContactHistoryBodySchema = z
  .object({
    type: typeSchema,
    summary: summarySchema,
    outcome: outcomeSchema,
    contactDate: contactDateSchema
      .optional()
      .meta({ description: 'When it happened. Defaults to now.' }),
  })
  .meta({ id: 'CreateContactHistoryRequest' });

export type CreateContactHistoryInput = z.output<typeof createContactHistoryBodySchema>;

export const updateContactHistoryBodySchema = z
  .object({
    type: typeSchema.optional(),
    summary: summarySchema.optional(),
    outcome: outcomeSchema,
    contactDate: contactDateSchema.optional(),
  })
  .refine((body) => Object.values(body).some((value) => value !== undefined), {
    message: 'Provide at least one field to update',
  })
  .meta({ id: 'UpdateContactHistoryRequest' });

export type UpdateContactHistoryInput = z.output<typeof updateContactHistoryBodySchema>;

const dateBound = (description: string) =>
  z.iso
    .datetime({ offset: true })
    .transform((value) => new Date(value))
    .optional()
    .meta({ description, override: { type: 'string', format: 'date-time' } });

const timelineQueryFields = {
  type: multiValueQuery(typeSchema, 'Only these interaction types'),
  from: dateBound('Only interactions at or after this time'),
  to: dateBound('Only interactions before this time'),
  order: z
    .enum(['desc', 'asc'])
    .default('desc')
    .meta({ description: '`desc` = newest first (default), `asc` = oldest first' }),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  cursor: cursorQuerySchema,
};

const fromBeforeTo = (query: { from?: Date | undefined; to?: Date | undefined }) =>
  !query.from || !query.to || query.from < query.to;
const fromBeforeToIssue = { message: '`from` must be before `to`', path: ['from'] };

/** One customer's timeline. */
export const customerTimelineQuerySchema = z
  .object(timelineQueryFields)
  .refine(fromBeforeTo, fromBeforeToIssue);

/** The activity feed across all of the user's customers. */
export const activityFeedQuerySchema = z
  .object({
    ...timelineQueryFields,
    customerId: z.uuid().optional().meta({ description: 'Only this customer' }),
  })
  .refine(fromBeforeTo, fromBeforeToIssue);

export type TimelineQuery = z.output<typeof activityFeedQuerySchema>;

// ---------------------------------------------------------------------------
// Responses (documentation)
// ---------------------------------------------------------------------------

export const contactHistoryEntrySchema = z
  .object({
    id: z.uuid(),
    customerId: z.uuid(),
    type: typeSchema,
    summary: z.string(),
    outcome: z.string().nullable(),
    contactDate: z.iso.datetime(),
    createdAt: z.iso.datetime(),
    updatedAt: z.iso.datetime(),
    customer: z
      .object({
        id: z.uuid(),
        firstName: z.string(),
        lastName: z.string(),
        company: z.string().nullable(),
      })
      .meta({ description: 'Who the interaction was with (for activity feeds)' }),
  })
  .meta({ id: 'ContactHistoryEntry' });
