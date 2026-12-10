import type { ZodOpenApiPathsObject } from 'zod-openapi';
import { z } from 'zod';
import { dataEnvelope, errorResponseSchema } from '../../docs/common.js';

export const healthPaths: ZodOpenApiPathsObject = {
  '/health': {
    get: {
      tags: ['Health'],
      summary: 'Liveness: the API process is running',
      responses: {
        '200': {
          description: 'Alive',
          content: {
            'application/json': {
              schema: dataEnvelope(z.object({ status: z.literal('ok') })),
            },
          },
        },
      },
    },
  },
  '/health/ready': {
    get: {
      tags: ['Health'],
      summary: 'Readiness: the API can reach its database',
      responses: {
        '200': {
          description: 'Ready',
          content: {
            'application/json': {
              schema: dataEnvelope(
                z.object({ status: z.literal('ok'), database: z.literal('up') }),
              ),
            },
          },
        },
        '503': {
          description: 'Database unavailable (`SERVICE_UNAVAILABLE`)',
          content: { 'application/json': { schema: errorResponseSchema } },
        },
      },
    },
  },
};
