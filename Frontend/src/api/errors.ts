import type { ErrorResponse } from './types.ts';

type ErrorBody = ErrorResponse['error'];

/** Error codes the client itself reacts to. The API documents the full list per endpoint. */
export const ErrorCode = {
  TOKEN_EXPIRED: 'TOKEN_EXPIRED',
  UNAUTHORIZED: 'UNAUTHORIZED',
  REFRESH_CONFLICT: 'REFRESH_CONFLICT',
  /** Client-side only: the request never got an HTTP response (offline, DNS, CORS...). */
  NETWORK_ERROR: 'NETWORK_ERROR',
} as const;

/**
 * A failed API call. `code` is the API's stable error code (branch on it, not on `message`);
 * `message` is safe to show to the user.
 */
export class ApiError extends Error {
  override readonly name = 'ApiError';
  readonly status: number;
  readonly code: string;
  readonly details: ErrorBody['details'];
  readonly requestId: string | undefined;

  constructor(status: number, body: Omit<ErrorBody, 'requestId'> & { requestId?: string }) {
    super(body.message);
    this.status = status;
    this.code = body.code;
    this.details = body.details;
    this.requestId = body.requestId;
  }

  /** Builds an ApiError from a non-2xx response and its parsed body (which may not be ours). */
  static fromResponse(response: Response, body: unknown): ApiError {
    if (isErrorResponse(body)) return new ApiError(response.status, body.error);
    return new ApiError(response.status, {
      code: response.status >= 500 ? 'INTERNAL_ERROR' : 'UNKNOWN_ERROR',
      message: `Request failed (${response.status} ${response.statusText})`.trim(),
    });
  }

  static network(cause: unknown): ApiError {
    const error = new ApiError(0, {
      code: ErrorCode.NETWORK_ERROR,
      message: 'Could not reach the server. Check your connection and try again.',
    });
    error.cause = cause;
    return error;
  }
}

export function isApiError(error: unknown, code?: string): error is ApiError {
  return error instanceof ApiError && (code === undefined || error.code === code);
}

/**
 * The API's validation errors for a form's fields, as `{ field: message }`.
 *
 * The API reports where each problem is as a dotted path starting with the request part,
 * e.g. `body.email` or `body.address.city`; the field is the rest (`email`). Bare paths
 * (`email`) are accepted too. Only the first message per field is kept, capitalised for
 * display; problems with fields the form doesn't have are left out.
 */
export function fieldErrorsFromApi<F extends string>(
  error: unknown,
  fields: readonly F[],
): Partial<Record<F, string>> {
  if (!(error instanceof ApiError) || error.code !== 'VALIDATION_ERROR' || !error.details) {
    return {};
  }
  const errors: Partial<Record<F, string>> = {};
  for (const { path, message } of error.details) {
    const field = path.replace(/^(body|query|params)\./, '');
    if ((fields as readonly string[]).includes(field)) {
      errors[field as F] ??= message.charAt(0).toUpperCase() + message.slice(1);
    }
  }
  return errors;
}

/** A message for any thrown value, for displaying errors in the UI. */
export function getErrorMessage(error: unknown): string {
  if (error instanceof Error && error.message) return error.message;
  return 'Something went wrong.';
}

function isErrorResponse(body: unknown): body is ErrorResponse {
  if (typeof body !== 'object' || body === null || !('error' in body)) return false;
  const { error } = body;
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    typeof error.code === 'string' &&
    'message' in error &&
    typeof error.message === 'string'
  );
}
