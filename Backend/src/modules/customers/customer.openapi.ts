import { z } from 'zod';
import type { ZodOpenApiPathsObject } from 'zod-openapi';
import { bearerAuth, errors } from '../../docs/common.js';
import { idParamsSchema } from '../../http/schemas.js';
import {
  createCustomerBodySchema,
  customerSchema,
  duplicateEmailWarningSchema,
  listCustomersQuerySchema,
  paginationMetaSchema,
  updateCustomerBodySchema,
} from './customer.schemas.js';

const json = <T extends z.ZodType>(schema: T) => ({ 'application/json': { schema } });

const customerWithWarnings = z.object({
  data: customerSchema,
  warnings: z.array(duplicateEmailWarningSchema),
});

const common = { tags: ['Customers'], security: bearerAuth };

export const customerPaths: ZodOpenApiPathsObject = {
  '/customers': {
    get: {
      ...common,
      summary: 'List, search, filter and sort customers',
      requestParams: { query: listCustomersQuerySchema },
      responses: {
        '200': {
          description: 'One page of customers',
          content: json(z.object({ data: z.array(customerSchema), meta: paginationMetaSchema })),
        },
        '400': errors.validation,
        '401': errors.unauthorized,
      },
    },
    post: {
      ...common,
      summary: 'Create a customer',
      description:
        'Duplicate emails are allowed; the response includes a `DUPLICATE_EMAIL` warning when ' +
        'other active customers already use the email.',
      requestBody: { content: json(createCustomerBodySchema) },
      responses: {
        '201': { description: 'Created', content: json(customerWithWarnings) },
        '400': errors.validation,
        '401': errors.unauthorized,
      },
    },
  },
  '/customers/{id}': {
    get: {
      ...common,
      summary: 'Get a customer',
      requestParams: { path: idParamsSchema },
      responses: {
        '200': { description: 'The customer', content: json(z.object({ data: customerSchema })) },
        '400': errors.validation,
        '401': errors.unauthorized,
        '404': errors.notFound,
      },
    },
    patch: {
      ...common,
      summary: 'Update a customer',
      description:
        'Send only the fields to change; `null` (or `""`) clears an optional field. Warns about ' +
        'duplicate emails when the email is set.',
      requestParams: { path: idParamsSchema },
      requestBody: { content: json(updateCustomerBodySchema) },
      responses: {
        '200': { description: 'Updated', content: json(customerWithWarnings) },
        '400': errors.validation,
        '401': errors.unauthorized,
        '404': errors.notFound,
      },
    },
    delete: {
      ...common,
      summary: 'Move a customer to the trash (soft delete)',
      description: 'Restorable with `POST /customers/{id}/restore`. History is kept.',
      requestParams: { path: idParamsSchema },
      responses: {
        '204': { description: 'Deleted' },
        '400': errors.validation,
        '401': errors.unauthorized,
        '404': errors.notFound,
      },
    },
  },
  '/customers/{id}/restore': {
    post: {
      ...common,
      summary: 'Restore a customer from the trash',
      requestParams: { path: idParamsSchema },
      responses: {
        '200': { description: 'Restored', content: json(customerWithWarnings) },
        '400': errors.validation,
        '401': errors.unauthorized,
        '404': { ...errors.notFound, description: 'Not in the trash (`NOT_FOUND`)' },
      },
    },
  },
};
