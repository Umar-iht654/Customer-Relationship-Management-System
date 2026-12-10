import type { Response } from 'express';

/**
 * Every success response has the shape `{ data, meta?, warnings? }`, and every error
 * `{ error: { code, message, details?, requestId } }` (see middleware/errorHandler.ts).
 */
export interface ResponseExtras {
  /** Pagination and similar information about the result. */
  meta?: Record<string, unknown>;
  /** Non-blocking notices, e.g. "another customer already uses this email". */
  warnings?: Warning[];
}

/** Something the client should show the user, though the request succeeded. */
export interface Warning {
  /** Stable, for clients to branch on, e.g. `DUPLICATE_EMAIL`. */
  code: string;
  message: string;
  details?: Record<string, unknown>;
}

export function ok<T>(res: Response, data: T, extras: ResponseExtras = {}): void {
  res.status(200).json({ data, ...extras });
}

export function created<T>(res: Response, data: T, extras: ResponseExtras = {}): void {
  res.status(201).json({ data, ...extras });
}

export function noContent(res: Response): void {
  res.status(204).end();
}
