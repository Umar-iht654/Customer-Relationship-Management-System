import { describe, expect, it } from 'vitest';
import { formatDue, quickPicks, reminderStatus } from './reminderTime.ts';

const LONDON = 'Europe/London';
// Monday 15 June 2026, 11:00 in London (BST, UTC+1).
const NOW = new Date('2026-06-15T10:00:00Z');
/** The local time as this environment's locale writes it (12- or 24-hour). */
const t = (iso: string) =>
  new Intl.DateTimeFormat(undefined, { timeStyle: 'short', timeZone: LONDON }).format(
    new Date(iso),
  );

describe('reminderStatus', () => {
  const status = (dueDate: string, completed = false, timeZone = LONDON) =>
    reminderStatus({ dueDate, completed }, NOW, timeZone);

  it('matches the API: overdue before now, today until local midnight, then upcoming', () => {
    expect(status('2026-06-15T08:00:00Z')).toBe('overdue'); // earlier today
    expect(status('2026-06-15T22:30:00Z')).toBe('today'); // 23:30 in London
    expect(status('2026-06-15T23:30:00Z')).toBe('upcoming'); // 00:30 tomorrow in London
    expect(status('2026-06-15T23:30:00Z', false, 'UTC')).toBe('today');
  });

  it('puts completed reminders apart, whenever they were due', () => {
    expect(status('2026-06-10T09:00:00Z', true)).toBe('completed');
  });
});

describe('formatDue', () => {
  const due = (iso: string) => formatDue(iso, LONDON, NOW);

  it('uses Today / Tomorrow / Yesterday for nearby days, with the local time', () => {
    expect(due('2026-06-15T15:00:00Z')).toBe(`Today, ${t('2026-06-15T15:00:00Z')}`);
    expect(due('2026-06-16T08:00:00Z')).toBe(`Tomorrow, ${t('2026-06-16T08:00:00Z')}`);
    expect(due('2026-06-14T13:30:00Z')).toBe(`Yesterday, ${t('2026-06-14T13:30:00Z')}`);
    // 23:30 UTC is already tomorrow in London.
    expect(due('2026-06-15T23:30:00Z')).toBe(`Tomorrow, ${t('2026-06-15T23:30:00Z')}`);
  });

  it('shows the weekday and date otherwise, and the year only when it differs', () => {
    expect(due('2026-06-22T08:00:00Z')).toMatch(/Mon.*22.*Jun|Mon.*Jun.*22/);
    expect(due('2026-06-22T08:00:00Z')).not.toMatch(/2026/);
    expect(due('2027-01-04T09:00:00Z')).toMatch(/2027/);
  });
});

describe('quickPicks', () => {
  const picks = (iso: string) => quickPicks(new Date(iso), LONDON).map((p) => p.value);

  it('offers tomorrow, next Monday and a week ahead, at 9am local time', () => {
    // Monday 15 June: next Monday is the 22nd (not today).
    expect(picks('2026-06-15T10:00:00Z')).toEqual([
      '2026-06-16T09:00',
      '2026-06-22T09:00',
      '2026-06-22T09:00',
    ]);
    // Wednesday 17 June
    expect(picks('2026-06-17T10:00:00Z')).toEqual([
      '2026-06-18T09:00',
      '2026-06-22T09:00',
      '2026-06-24T09:00',
    ]);
    // Sunday 21 June: next Monday is tomorrow.
    expect(picks('2026-06-21T10:00:00Z')[1]).toBe('2026-06-22T09:00');
  });

  it('works from the local date: late Sunday evening UTC is already Monday in Tokyo', () => {
    expect(quickPicks(new Date('2026-06-21T20:00:00Z'), 'Asia/Tokyo')[0]!.value).toBe(
      '2026-06-23T09:00',
    );
  });
});
