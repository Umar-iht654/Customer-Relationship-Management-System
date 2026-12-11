import type { CSSProperties } from 'react';

const STEP_MS = 24;
const MAX_STEPS = 10;

/**
 * An `animationDelay` for the nth item of a list that animates in, so rows cascade rather
 * than appear at once. Capped, so a long list never makes anyone wait.
 */
export function stagger(index: number, step = STEP_MS): CSSProperties {
  return { animationDelay: `${Math.min(index, MAX_STEPS) * step}ms` };
}
