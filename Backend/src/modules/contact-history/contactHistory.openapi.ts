import { z } from 'zod';
import type { ZodOpenApiPathsObject } from 'zod-openapi';
import { bearerAuth, dataEnvelope, errors } from '../../docs/common.js';
import { cursorMetaSchema } from '../../http/cursor.js';
import { idParamsSchema } from '../../http/schemas.js';
import {
  activityFeedQuerySchema,
  contactHistoryEntrySchema,
  createContactHistoryBodySchema,
  customerIdParamsSchema,
  customerTimelineQuerySchema,
  updateContactHistoryBodySchema,
} from './contactHistory.schemas.js';

const json = <T extends z.ZodType>(schema: T) => ({ 'application/json': { schema } });
const page = json(z.object({ data: z.array(contactHistoryEntrySchema), meta: cursorMetaSchema }));
const entry = json(dataEnvelope(contactHistoryEntrySchema));
const common = { tags: ['Contact history'], security: bearerAuth };

const pagingNote =
  'Ordered by `contactDate` (when the interaction happened). Paged with a cursor: pass ' +
  '`meta.nextCursor` as `cursor` to get the next page while `meta.hasMore` is true.';

export const contactHistoryPaths: ZodOpenApiPathsObject = {
  '/contact-history': {
    get: {
      ...common,
      summary: "Activity feed: interactions across all the user's customers",
      description: `${pagingNote} Interactions with customers in the trash are excluded.`,
      requestParams: { query: activityFeedQuerySchema },
      responses: {
        '200': { description: 'One page of interactions', content: page },
        '400': errors.validation,
        '401': errors.unauthorized,
      },
    },
  },
  '/customers/{customerId}/contact-history': {
    get: {
      ...common,
      summary: "A customer's interaction timeline",
      description: pagingNote,
      requestParams: { path: customerIdParamsSchema, query: customerTimelineQuerySchema },
      responses: {
        '200': { description: 'One page of interactions', content: page },
        '400': errors.validation,
        '401': errors.unauthorized,
        '404': { ...errors.notFound, description: 'Customer not found (or in the trash)' },
      },
    },
    post: {
      ...common,
      summary: 'Record an interaction with a customer',
      requestParams: { path: customerIdParamsSchema },
      requestBody: { content: json(createContactHistoryBodySchema) },
      responses: {
        '201': { description: 'Recorded', content: entry },
        '400': errors.validation,
        '401': errors.unauthorized,
        '404': { ...errors.notFound, description: 'Customer not found (or in the trash)' },
      },
    },
  },
  '/contact-history/{id}': {
    get: {
      ...common,
      summary: 'Get an interaction',
      requestParams: { path: idParamsSchema },
      responses: {
        '200': { description: 'The interaction', content: entry },
        '400': errors.validation,
        '401': errors.unauthorized,
        '404': errors.notFound,
      },
    },
    patch: {
      ...common,
      summary: 'Update an interaction',
      description: 'Send only the fields to change; `null` (or `""`) clears the outcome.',
      requestParams: { path: idParamsSchema },
      requestBody: { content: json(updateContactHistoryBodySchema) },
      responses: {
        '200': { description: 'Updated', content: entry },
        '400': errors.validation,
        '401': errors.unauthorized,
        '404': errors.notFound,
      },
    },
    delete: {
      ...common,
      summary: 'Delete an interaction (soft delete)',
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
