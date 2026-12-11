import { describe, expect, it } from 'vitest';
import { addDays, fromZonedInput, toZonedDate, toZonedInput } from './timezone.ts';

describe('time zone conversion', () => {
  it('reads an instant as the clock in another zone shows it', () => {
    expect(toZonedInput('2026-07-01T12:00:00Z', 'Europe/London')).toBe('2026-07-01T13:00'); // BST
    expect(toZonedInput('2026-01-15T12:00:00Z', 'Europe/London')).toBe('2026-01-15T12:00'); // GMT
    expect(toZonedInput('2026-01-15T03:30:00Z', 'America/New_York')).toBe('2026-01-14T22:30');
    expect(toZonedInput('2026-01-15T12:00:00Z', 'Asia/Kolkata')).toBe('2026-01-15T17:30');
    expect(toZonedDate('2026-01-15T03:30:00Z', 'America/New_York')).toBe('2026-01-14');
  });

  it('turns a wall-clock time in a zone back into the right instant', () => {
    expect(fromZonedInput('2026-07-01T13:00', 'Europe/London')?.toISOString()).toBe(
      '2026-07-01T12:00:00.000Z',
    );
    expect(fromZonedInput('2026-01-14T22:30', 'America/New_York')?.toISOString()).toBe(
      '2026-01-15T03:30:00.000Z',
    );
    expect(fromZonedInput('2026-01-15', 'Asia/Kolkata')?.toISOString()).toBe(
      '2026-01-14T18:30:00.000Z', // midnight there
    );
  });

  it('round-trips across daylight-saving changes', () => {
    for (const iso of ['2026-03-29T00:59:00Z', '2026-03-29T01:01:00Z', '2026-10-25T00:30:00Z']) {
      const local = toZonedInput(iso, 'Europe/London');
      expect(fromZonedInput(local, 'Europe/London')?.toISOString()).toBe(
        new Date(iso).toISOString(),
      );
    }
  });

  it('picks the first of a repeated hour, and skips over a missing one', () => {
    // 25 Oct 2026, London: 01:00-02:00 happens twice (BST, then GMT).
    expect(fromZonedInput('2026-10-25T01:30', 'Europe/London')?.toISOString()).toBe(
      '2026-10-25T00:30:00.000Z',
    );
    // 29 Mar 2026, London: 01:00-02:00 never happens; 01:30 lands at 02:30 BST.
    const gap = fromZonedInput('2026-03-29T01:30', 'Europe/London')!;
    expect(toZonedInput(gap, 'Europe/London')).toBe('2026-03-29T02:30');
  });

  it('rejects values that are not real dates', () => {
    expect(fromZonedInput('2026-02-31', 'Europe/London')).toBeNull();
    expect(fromZonedInput('yesterday', 'Europe/London')).toBeNull();
    expect(fromZonedInput('', 'Europe/London')).toBeNull();
  });

  it('adds calendar days', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
  });
});
