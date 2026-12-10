/** Machine-readable error codes returned in `error.code`. Clients should branch on these. */
export type ErrorCode =
  | 'BAD_REQUEST'
  | 'VALIDATION_ERROR'
  | 'UNAUTHORIZED'
  /** Wrong email or password. Deliberately doesn't say which. */
  | 'INVALID_CREDENTIALS'
  /** Access token expired: call POST /auth/refresh, then retry the request. */
  | 'TOKEN_EXPIRED'
  /** Refresh token or session expired: the user must log in again. */
  | 'SESSION_EXPIRED'
  /** Another request just rotated this refresh token: retry once (the cookie is now updated). */
  | 'REFRESH_CONFLICT'
  | 'FORBIDDEN'
  | 'NOT_FOUND'
  | 'CONFLICT'
  | 'PAYLOAD_TOO_LARGE'
  | 'RATE_LIMITED'
  | 'INTERNAL_ERROR'
  | 'SERVICE_UNAVAILABLE';

export interface ValidationIssue {
  /** Dotted location, e.g. `body.email` or `query.page`. */
  path: string;
  message: string;
}

/**
 * An error that is safe to show to the client. Anything that is not an AppError
 * (or a known library error) becomes a generic 500 so internals never leak.
 */
export class AppError extends Error {
  constructor(
    readonly statusCode: number,
    readonly code: ErrorCode,
    message: string,
    readonly details?: ValidationIssue[],
  ) {
    super(message);
    this.name = 'AppError';
  }

  static badRequest(message = 'Bad request') {
    return new AppError(400, 'BAD_REQUEST', message);
  }

  static validation(details: ValidationIssue[], message = 'Request validation failed') {
    return new AppError(400, 'VALIDATION_ERROR', message, details);
  }

  static unauthorized(message = 'Authentication required') {
    return new AppError(401, 'UNAUTHORIZED', message);
  }

  static forbidden(message = 'You do not have permission to do that') {
    return new AppError(403, 'FORBIDDEN', message);
  }

  /** Also used when a record exists but belongs to another user, so ids can't be probed. */
  static notFound(resource = 'Resource') {
    return new AppError(404, 'NOT_FOUND', `${resource} not found`);
  }

  static conflict(message: string) {
    return new AppError(409, 'CONFLICT', message);
  }
}
