import { z } from 'zod';
import type { ZodOpenApiPathsObject } from 'zod-openapi';
import { bearerAuth, dataEnvelope, errors } from '../../docs/common.js';
import { cursorMetaSchema } from '../../http/cursor.js';
import { idParamsSchema } from '../../http/schemas.js';
import {
  createNoteBodySchema,
  customerIdParamsSchema,
  noteListQuerySchema,
  noteSchema,
  updateNoteBodySchema,
} from './note.schemas.js';

const json = <T extends z.ZodType>(schema: T) => ({ 'application/json': { schema } });
const page = json(z.object({ data: z.array(noteSchema), meta: cursorMetaSchema }));
const one = json(dataEnvelope(noteSchema));
const common = { tags: ['Notes'], security: bearerAuth };

export const notePaths: ZodOpenApiPathsObject = {
  '/customers/{customerId}/notes': {
    get: {
      ...common,
      summary: "A customer's notes",
      description:
        'Newest first. Paged with a cursor: pass `meta.nextCursor` as `cursor` to get the ' +
        'next page while `meta.hasMore` is true.',
      requestParams: { path: customerIdParamsSchema, query: noteListQuerySchema },
      responses: {
        '200': { description: 'One page of notes', content: page },
        '400': errors.validation,
        '401': errors.unauthorized,
        '404': { ...errors.notFound, description: 'Customer not found (or in the trash)' },
      },
    },
    post: {
      ...common,
      summary: 'Add a note to a customer',
      requestParams: { path: customerIdParamsSchema },
      requestBody: { content: json(createNoteBodySchema) },
      responses: {
        '201': { description: 'Added', content: one },
        '400': errors.validation,
        '401': errors.unauthorized,
        '404': { ...errors.notFound, description: 'Customer not found (or in the trash)' },
      },
    },
  },
  '/notes/{id}': {
    get: {
      ...common,
      summary: 'Get a note',
      requestParams: { path: idParamsSchema },
      responses: {
        '200': { description: 'The note', content: one },
        '400': errors.validation,
        '401': errors.unauthorized,
        '404': errors.notFound,
      },
    },
    patch: {
      ...common,
      summary: "Edit a note's content",
      description:
        'Sets `editedAt`. Sending the same content again changes nothing and leaves the note ' +
        'unedited.',
      requestParams: { path: idParamsSchema },
      requestBody: { content: json(updateNoteBodySchema) },
      responses: {
        '200': { description: 'Updated', content: one },
        '400': errors.validation,
        '401': errors.unauthorized,
        '404': errors.notFound,
      },
    },
    delete: {
      ...common,
      summary: 'Delete a note (soft delete)',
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
