import { describe, expect, it } from 'vitest';
import { ApiError } from '../api/errors.ts';
import { shouldRetry } from './queryClient.ts';

const apiError = (status: number) => new ApiError(status, { code: 'X', message: 'x' });

describe('shouldRetry', () => {
  it('retries network failures and server errors, up to twice', () => {
    expect(shouldRetry(0, ApiError.network(new TypeError('offline')))).toBe(true);
    expect(shouldRetry(1, apiError(503))).toBe(true);
    expect(shouldRetry(2, apiError(503))).toBe(false);
  });

  it('does not retry client errors or unexpected exceptions', () => {
    for (const status of [400, 401, 403, 404, 409, 429]) {
      expect(shouldRetry(0, apiError(status))).toBe(false);
    }
    expect(shouldRetry(0, new TypeError('bug'))).toBe(false);
  });
});
