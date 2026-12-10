import type { Request, RequestHandler, Response } from 'express';
import type { z } from 'zod';
import { AppError, type ValidationIssue } from '../errors/AppError.js';

export interface RequestSchemas {
  params?: z.ZodType;
  query?: z.ZodType;
  body?: z.ZodType;
}

type Parsed<S extends RequestSchemas, K extends keyof RequestSchemas> = S[K] extends z.ZodType
  ? z.output<S[K]>
  : undefined;

/** The validated, typed request input handed to a controller. */
export interface ValidatedInput<S extends RequestSchemas> {
  params: Parsed<S, 'params'>;
  query: Parsed<S, 'query'>;
  body: Parsed<S, 'body'>;
}

export function toValidationIssues(
  issues: readonly z.core.$ZodIssue[],
  prefix?: string,
): ValidationIssue[] {
  return issues.map((issue) => ({
    path: [prefix, ...issue.path.map(String)].filter(Boolean).join('.'),
    message: issue.message,
  }));
}

/**
 * Wraps a controller with request validation.
 *
 * Only fields declared in the schemas reach the controller (Zod strips the rest),
 * which blocks mass assignment such as a client sending its own `userId`.
 * All failing parts (params, query, body) are reported together as a 400.
 *
 * @example
 * export const create = handler({ body: createCustomerSchema }, async ({ body }, req, res) => {
 *   created(res, await customerService.create(req.user.id, body));
 * });
 */
export function handler<S extends RequestSchemas>(
  schemas: S,
  controller: (input: ValidatedInput<S>, req: Request, res: Response) => Promise<void> | void,
): RequestHandler {
  const parts = ['params', 'query', 'body'] as const;

  return async (req, res) => {
    const input: Record<string, unknown> = {};
    const issues: ValidationIssue[] = [];

    for (const part of parts) {
      const schema = schemas[part];
      if (!schema) continue;
      const result = await schema.safeParseAsync(req[part] ?? {});
      if (result.success) input[part] = result.data;
      else issues.push(...toValidationIssues(result.error.issues, part));
    }

    if (issues.length > 0) throw AppError.validation(issues);

    // Express 5 forwards a rejected promise to the error handler automatically.
    await controller(input as unknown as ValidatedInput<S>, req, res);
  };
}
