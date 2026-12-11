import { describe, expect, it } from 'vitest';
import { formatCalendarDate, formatRelativeTime, initials } from './format.ts';
import { describeUserAgent } from './userAgent.ts';

describe('formatCalendarDate', () => {
  it('never shifts an API calendar date by a day, whatever the local time zone', () => {
    // Parsed and formatted in UTC, so 1 January stays 1 January.
    expect(formatCalendarDate('2026-01-01')).toMatch(/1/);
    expect(formatCalendarDate('2026-01-01')).toMatch(/Jan/);
    expect(formatCalendarDate('2026-03-01', 'month')).toMatch(/Mar/);
  });
});

describe('formatRelativeTime', () => {
  const now = new Date('2026-01-10T12:00:00Z');
  it('uses the largest sensible unit', () => {
    expect(formatRelativeTime('2026-01-10T11:59:30Z', now)).toBe('just now');
    expect(formatRelativeTime('2026-01-10T09:00:00Z', now)).toBe('3 hours ago');
    expect(formatRelativeTime('2026-01-09T12:00:00Z', now)).toBe('yesterday');
    expect(formatRelativeTime('2025-12-27T12:00:00Z', now)).toBe('2 weeks ago');
  });
});

describe('initials', () => {
  it('takes the first letters of up to two names', () => {
    expect(initials('Ada Lovelace')).toBe('AL');
    expect(initials('grace brewster hopper')).toBe('GB');
    expect(initials('  ')).toBe('');
  });
});

describe('describeUserAgent', () => {
  it.each([
    [
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36 Edg/140.0.0.0',
      'Edge on Windows',
    ],
    [
      'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15',
      'Safari on macOS',
    ],
    ['Mozilla/5.0 (X11; Linux x86_64; rv:140.0) Gecko/20100101 Firefox/140.0', 'Firefox on Linux'],
    [
      'Mozilla/5.0 (Linux; Android 15) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0 Mobile Safari/537.36',
      'Chrome on Android',
    ],
    ['curl/8.0', 'Unknown browser'],
    [null, 'Unknown device'],
  ])('%s -> %s', (userAgent, expected) => {
    expect(describeUserAgent(userAgent)).toBe(expected);
  });
});
