import { z } from 'zod';
import type { ZodOpenApiPathsObject } from 'zod-openapi';
import { bearerAuth, dataEnvelope, errors } from '../../docs/common.js';
import {
  activityItemSchema,
  activityQuerySchema,
  contactStatsQuerySchema,
  contactStatsSchema,
  customerStatsQuerySchema,
  customerStatsSchema,
} from './dashboard.schemas.js';

const json = <T extends z.ZodType>(schema: T) => ({ 'application/json': { schema } });
const common = { tags: ['Dashboard'], security: bearerAuth };
const scopeNote =
  "Only the logged-in user's data. Customers in the trash and deleted interactions are excluded.";

export const dashboardPaths: ZodOpenApiPathsObject = {
  '/dashboard/customers': {
    get: {
      ...common,
      summary: 'Customer statistics',
      description:
        'Totals and win rate, new customers this period vs the previous one (and over time), ' +
        `and breakdowns by pipeline status and source. ${scopeNote}`,
      requestParams: { query: customerStatsQuerySchema },
      responses: {
        '200': { description: 'Statistics', content: json(dataEnvelope(customerStatsSchema)) },
        '400': errors.validation,
        '401': errors.unauthorized,
      },
    },
  },
  '/dashboard/contact-history': {
    get: {
      ...common,
      summary: 'Contact history analytics',
      description:
        'Interactions this period vs the previous one (and over time), breakdown by type, ' +
        'most-contacted customers, and open-pipeline customers that need a follow-up. ' +
        scopeNote,
      requestParams: { query: contactStatsQuerySchema },
      responses: {
        '200': { description: 'Analytics', content: json(dataEnvelope(contactStatsSchema)) },
        '400': errors.validation,
        '401': errors.unauthorized,
      },
    },
  },
  '/dashboard/activity': {
    get: {
      ...common,
      summary: 'Recent activity',
      description: `Interactions and newly added customers, newest first. ${scopeNote}`,
      requestParams: { query: activityQuerySchema },
      responses: {
        '200': {
          description: 'Recent activity',
          content: json(dataEnvelope(z.array(activityItemSchema))),
        },
        '400': errors.validation,
        '401': errors.unauthorized,
      },
    },
  },
};
