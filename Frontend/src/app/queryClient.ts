import { QueryClient } from '@tanstack/react-query';
import { ApiError } from '../api/errors.ts';

const MAX_RETRIES = 2;

/**
 * Retry only what can succeed on a second try: network failures and server errors.
 * A 4xx (validation, not found, unauthorised, rate limited) won't change by retrying.
 */
export function shouldRetry(failureCount: number, error: unknown): boolean {
  if (failureCount >= MAX_RETRIES) return false;
  if (error instanceof ApiError) return error.status === 0 || error.status >= 500;
  return false; // a bug in our code, not a flaky request
}

export function createQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 30_000,
        retry: shouldRetry,
      },
      mutations: {
        retry: false,
      },
    },
  });
}
