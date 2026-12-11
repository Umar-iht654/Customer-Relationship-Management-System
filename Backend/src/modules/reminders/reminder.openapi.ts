import { z } from 'zod';
import type { ZodOpenApiPathsObject } from 'zod-openapi';
import { bearerAuth, dataEnvelope, errors } from '../../docs/common.js';
import { cursorMetaSchema } from '../../http/cursor.js';
import { idParamsSchema } from '../../http/schemas.js';
import {
  createReminderBodySchema,
  customerIdParamsSchema,
  reminderCountsQuerySchema,
  reminderCountsSchema,
  reminderListQuerySchema,
  reminderSchema,
  updateReminderBodySchema,
} from './reminder.schemas.js';

const json = <T extends z.ZodType>(schema: T) => ({ 'application/json': { schema } });
const page = json(z.object({ data: z.array(reminderSchema), meta: cursorMetaSchema }));
const one = json(dataEnvelope(reminderSchema));
const common = { tags: ['Reminders'], security: bearerAuth };
const customerNotFound = {
  ...errors.notFound,
  description: 'Customer not found (or in the trash)',
};

export const reminderPaths: ZodOpenApiPathsObject = {
  '/reminders': {
    get: {
      ...common,
      summary: 'List reminders',
      description:
        "Across all the user's customers, or one with `customerId`. Reminders of customers " +
        'in the trash are excluded. "Today" uses the account time zone. Paged with a cursor: ' +
        'pass `meta.nextCursor` as `cursor` (same `view`) while `meta.hasMore` is true.',
      requestParams: { query: reminderListQuerySchema },
      responses: {
        '200': { description: 'One page of reminders', content: page },
        '400': errors.validation,
        '401': errors.unauthorized,
        '404': customerNotFound,
      },
    },
  },
  '/reminders/counts': {
    get: {
      ...common,
      summary: 'How many reminders are overdue, due today, upcoming and completed',
      requestParams: { query: reminderCountsQuerySchema },
      responses: {
        '200': {
          description: 'Counts per view',
          content: json(dataEnvelope(reminderCountsSchema)),
        },
        '400': errors.validation,
        '401': errors.unauthorized,
        '404': customerNotFound,
      },
    },
  },
  '/customers/{customerId}/reminders': {
    post: {
      ...common,
      summary: 'Add a follow-up reminder to a customer',
      requestParams: { path: customerIdParamsSchema },
      requestBody: { content: json(createReminderBodySchema) },
      responses: {
        '201': { description: 'Added', content: one },
        '400': errors.validation,
        '401': errors.unauthorized,
        '404': customerNotFound,
      },
    },
  },
  '/reminders/{id}': {
    get: {
      ...common,
      summary: 'Get a reminder',
      requestParams: { path: idParamsSchema },
      responses: {
        '200': { description: 'The reminder', content: one },
        '400': errors.validation,
        '401': errors.unauthorized,
        '404': errors.notFound,
      },
    },
    patch: {
      ...common,
      summary: 'Update a reminder: title, due date, or complete / reopen it',
      description: 'Send only the fields to change.',
      requestParams: { path: idParamsSchema },
      requestBody: { content: json(updateReminderBodySchema) },
      responses: {
        '200': { description: 'Updated', content: one },
        '400': errors.validation,
        '401': errors.unauthorized,
        '404': errors.notFound,
      },
    },
    delete: {
      ...common,
      summary: 'Delete a reminder (soft delete)',
      requestParams: { path: idParamsSchema },
      responses: {
        '204': { description: 'Deleted' },
        '400': errors.validation,
        '401': errors.unauthorized,
        '404': errors.notFound,
      },
    },
  },
};
