import { z } from 'zod';
import type { ZodOpenApiResponseObject } from 'zod-openapi';

/** The standard error envelope (see middleware/errorHandler.ts). */
export const errorResponseSchema = z
  .object({
    error: z.object({
      code: z.string().meta({ example: 'VALIDATION_ERROR' }),
      message: z.string(),
      details: z.array(z.object({ path: z.string(), message: z.string() })).optional(),
      requestId: z.string(),
    }),
  })
  .meta({ id: 'ErrorResponse' });

const errorContent = { 'application/json': { schema: errorResponseSchema } };

/** Reusable error responses for route documentation. */
export const errors = {
  validation: { description: 'Invalid request (`VALIDATION_ERROR`)', content: errorContent },
  unauthorized: {
    description:
      'Missing, invalid or revoked access token (`UNAUTHORIZED`), or expired (`TOKEN_EXPIRED` — refresh and retry)',
    content: errorContent,
  },
  notFound: {
    description: 'Not found, or owned by another user (`NOT_FOUND`)',
    content: errorContent,
  },
  conflict: { description: 'Conflict (`CONFLICT`)', content: errorContent },
  forbidden: {
    description: 'Request from an untrusted origin (`FORBIDDEN`)',
    content: errorContent,
  },
  rateLimited: { description: 'Too many requests (`RATE_LIMITED`)', content: errorContent },
} satisfies Record<string, ZodOpenApiResponseObject>;

/** Wraps a data schema in the `{ data }` success envelope. */
export function dataEnvelope<T extends z.ZodType>(schema: T) {
  return z.object({ data: schema });
}

export const bearerAuth = [{ bearerAuth: [] }];
