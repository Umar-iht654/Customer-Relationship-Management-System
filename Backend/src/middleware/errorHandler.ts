import type { ErrorRequestHandler, RequestHandler } from 'express';
import { ZodError } from 'zod';
import { AppError } from '../errors/AppError.js';
import { Prisma } from '../generated/prisma/client.js';
import { toValidationIssues } from '../http/validation.js';

/** Shape of errors raised by body-parser (malformed JSON, oversized bodies, ...). */
interface HttpLibraryError {
  status: number;
  type?: string;
  expose?: boolean;
}

function isHttpLibraryError(err: unknown): err is HttpLibraryError {
  return (
    typeof err === 'object' &&
    err !== null &&
    'status' in err &&
    typeof err.status === 'number' &&
    err.status >= 400 &&
    err.status < 500
  );
}

/** Maps anything thrown in a request to a client-safe AppError. */
export function toAppError(err: unknown): AppError {
  if (err instanceof AppError) return err;

  if (err instanceof ZodError) return AppError.validation(toValidationIssues(err.issues));

  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    switch (err.code) {
      case 'P2002': // unique constraint
        return AppError.conflict('A record with these details already exists');
      case 'P2003': // foreign key: related record missing or owned by someone else
        return AppError.notFound('Related resource');
      case 'P2025': // record to update/delete not found
        return AppError.notFound();
    }
  }

  if (isHttpLibraryError(err)) {
    if (err.type === 'entity.parse.failed') return AppError.badRequest('Malformed JSON body');
    if (err.type === 'entity.too.large') {
      return new AppError(413, 'PAYLOAD_TOO_LARGE', 'Request body is too large');
    }
    return new AppError(err.status, 'BAD_REQUEST', 'Bad request');
  }

  return new AppError(500, 'INTERNAL_ERROR', 'Something went wrong');
}

/**
 * What gets written to the log for an unexpected error. Prisma error messages can quote
 * the query's arguments (for example a password hash on user creation), and log
 * redaction can't see inside a message string, so Prisma errors are logged by type,
 * code and metadata only. Other errors are logged in full, with their stack.
 */
export function loggableError(err: unknown): unknown {
  if (
    err instanceof Prisma.PrismaClientKnownRequestError ||
    err instanceof Prisma.PrismaClientUnknownRequestError ||
    err instanceof Prisma.PrismaClientValidationError ||
    err instanceof Prisma.PrismaClientInitializationError ||
    err instanceof Prisma.PrismaClientRustPanicError
  ) {
    return {
      type: err.name,
      ...('code' in err && { code: err.code }),
      ...('meta' in err && { meta: err.meta }),
      ...('errorCode' in err && { errorCode: err.errorCode }),
      clientVersion: err.clientVersion,
      stack: err.stack?.split('\n').slice(1).join('\n'), // frames only, without the message
    };
  }
  return err;
}

export const errorHandler: ErrorRequestHandler = (err, req, res, next) => {
  // Response already started streaming: let Express close the connection.
  if (res.headersSent) {
    next(err);
    return;
  }

  const appError = toAppError(err);

  // 5xx are bugs or outages: log the original error with its stack.
  // 4xx are client mistakes: pino-http already logs them at warn level.
  if (appError.statusCode >= 500) req.log.error({ err: loggableError(err) }, 'Unhandled error');

  res.status(appError.statusCode).json({
    error: {
      code: appError.code,
      message: appError.message,
      ...(appError.details && { details: appError.details }),
      requestId: req.id,
    },
  });
};

export const notFoundHandler: RequestHandler = () => {
  throw AppError.notFound('Route');
};
