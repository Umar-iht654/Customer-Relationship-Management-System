import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { Prisma } from '../../src/generated/prisma/client.js';
import { serializeRequest } from '../../src/lib/logger.js';
import { loggableError, toAppError } from '../../src/middleware/errorHandler.js';

const prismaError = (code: string) =>
  new Prisma.PrismaClientKnownRequestError('db error', { code, clientVersion: 'test' });

describe('toAppError', () => {
  it.each([
    ['P2002', 409, 'CONFLICT'],
    ['P2003', 404, 'NOT_FOUND'],
    ['P2025', 404, 'NOT_FOUND'],
  ])('maps Prisma %s to %i %s', (code, status, errorCode) => {
    const error = toAppError(prismaError(code));
    expect(error.statusCode).toBe(status);
    expect(error.code).toBe(errorCode);
  });

  it('treats unknown Prisma errors as internal errors', () => {
    expect(toAppError(prismaError('P1001')).statusCode).toBe(500);
  });

  it('turns a ZodError into a validation error with paths', () => {
    const result = z.object({ email: z.email() }).safeParse({ email: 'nope' });
    if (result.success) throw new Error('expected failure');

    const error = toAppError(result.error);
    expect(error.statusCode).toBe(400);
    expect(error.details).toEqual([{ path: 'email', message: expect.any(String) }]);
  });

  it('treats thrown non-errors as internal errors', () => {
    expect(toAppError('a string').statusCode).toBe(500);
    expect(toAppError(null).statusCode).toBe(500);
  });
});

describe('loggableError', () => {
  it('logs Prisma errors without their message, which can quote query arguments', () => {
    const err = new Prisma.PrismaClientValidationError(
      'Invalid prisma.user.create() invocation: { passwordHash: "$argon2id$secret-hash" }',
      { clientVersion: 'test' },
    );

    const logged = JSON.stringify(loggableError(err));

    expect(logged).toContain('PrismaClientValidationError');
    expect(logged).not.toContain('secret-hash');
  });

  it('keeps code and metadata for known Prisma errors', () => {
    const err = new Prisma.PrismaClientKnownRequestError('Unique constraint failed', {
      code: 'P2002',
      clientVersion: 'test',
      meta: { modelName: 'User' },
    });

    expect(loggableError(err)).toMatchObject({ code: 'P2002', meta: { modelName: 'User' } });
  });

  it('logs other errors unchanged', () => {
    const err = new Error('boom');
    expect(loggableError(err)).toBe(err);
  });
});

describe('serializeRequest', () => {
  it('leaves the query string (search terms, emails) out of access logs', () => {
    expect(
      serializeRequest({ id: 'r1', method: 'GET', url: '/api/v1/customers?q=jane&email=j@x.com' }),
    ).toEqual({ id: 'r1', method: 'GET', path: '/api/v1/customers' });
  });
});
