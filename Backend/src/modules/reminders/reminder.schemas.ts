import { z } from 'zod';
import { cursorQuerySchema } from '../../http/cursor.js';

const EARLIEST = new Date('1900-01-01T00:00:00Z');
const LATEST = new Date('2200-01-01T00:00:00Z');

const titleSchema = z
  .string()
  .trim()
  .min(1, 'cannot be empty')
  .max(200)
  .meta({ example: 'Call back about the spring order' });

/**
 * When the follow-up is due, as ISO 8601 with a time zone (`2026-12-14T09:00:00Z` or
 * `…+01:00`). A past date is allowed (logging something already overdue).
 */
const dueDateSchema = z.iso
  .datetime({ offset: true })
  .transform((value) => new Date(value))
  .refine((date) => date >= EARLIEST && date < LATEST, 'must be between 1900 and 2200')
  .meta({ example: '2026-12-14T09:00:00Z', override: { type: 'string', format: 'date-time' } });

// ---------------------------------------------------------------------------
// Requests
// ---------------------------------------------------------------------------

export const customerIdParamsSchema = z.object({
  customerId: z.uuid().meta({ param: { description: 'Customer id' } }),
});

export const createReminderBodySchema = z
  .object({ title: titleSchema, dueDate: dueDateSchema })
  .meta({ id: 'CreateReminderRequest' });

export type CreateReminderInput = z.output<typeof createReminderBodySchema>;

export const updateReminderBodySchema = z
  .object({
    title: titleSchema.optional(),
    dueDate: dueDateSchema.optional(),
    completed: z.boolean().optional().meta({ description: '`true` completes, `false` reopens' }),
  })
  .refine((body) => Object.values(body).some((value) => value !== undefined), {
    message: 'Provide at least one field to update',
  })
  .meta({ id: 'UpdateReminderRequest' });

export type UpdateReminderInput = z.output<typeof updateReminderBodySchema>;

/**
 * Which reminders to list. "Today" is the user's account time zone. Open reminders due
 * earlier today count as overdue, not "today".
 */
export const REMINDER_VIEWS = ['open', 'overdue', 'today', 'upcoming', 'completed', 'all'] as const;
export type ReminderView = (typeof REMINDER_VIEWS)[number];

export const reminderListQuerySchema = z.object({
  view: z
    .enum(REMINDER_VIEWS)
    .default('open')
    .meta({
      description:
        '`open` (default): not completed, soonest first. `overdue`: open and past due. ' +
        '`today`: open and due later today. `upcoming`: open and due after today. ' +
        '`completed`: most recently due first. `all`: everything, soonest first.',
    }),
  customerId: z.uuid().optional().meta({ description: 'Only this customer' }),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  cursor: cursorQuerySchema,
});

export type ReminderListQuery = z.output<typeof reminderListQuerySchema>;

export const reminderCountsQuerySchema = z.object({
  customerId: z.uuid().optional().meta({ description: 'Only this customer' }),
});

// ---------------------------------------------------------------------------
// Responses (documentation)
// ---------------------------------------------------------------------------

export const reminderSchema = z
  .object({
    id: z.uuid(),
    customerId: z.uuid(),
    title: z.string(),
    dueDate: z.iso.datetime(),
    completed: z.boolean(),
    createdAt: z.iso.datetime(),
    updatedAt: z.iso.datetime(),
    customer: z
      .object({
        id: z.uuid(),
        firstName: z.string(),
        lastName: z.string(),
        company: z.string().nullable(),
      })
      .meta({ description: 'Who the reminder is about (for lists across customers)' }),
  })
  .meta({ id: 'Reminder' });

export const reminderCountsSchema = z
  .object({
    overdue: z.number().int(),
    today: z.number().int(),
    upcoming: z.number().int(),
    open: z.number().int().meta({ description: 'overdue + today + upcoming' }),
    completed: z.number().int(),
  })
  .meta({ id: 'ReminderCounts' });
