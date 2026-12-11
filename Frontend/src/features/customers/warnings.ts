import type { DuplicateEmailWarning } from '../../api/types.ts';

/**
 * The API's warnings as one sentence for a notification. Its messages are written for
 * people ("x@y.com is already used by another customer: Grace Hopper").
 */
export function describeWarnings(warnings: DuplicateEmailWarning[]): string | undefined {
  if (warnings.length === 0) return undefined;
  return warnings.map((warning) => `${warning.message}.`).join(' ');
}
