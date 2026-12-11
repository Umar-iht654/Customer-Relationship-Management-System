import { describe, expect, it } from 'vitest';
import type { ContactHistoryEntry } from '../../api/types.ts';
import {
  emptyInteraction,
  toCreateInteraction,
  toUpdateInteraction,
  validateInteraction,
  valuesFromEntry,
} from './interactionForm.ts';

const TZ = 'America/New_York';
const now = new Date('2026-06-15T16:00:00Z'); // 12:00 in New York

const entry: ContactHistoryEntry = {
  id: 'e1',
  customerId: 'c1',
  type: 'MEETING',
  summary: 'Site visit',
  outcome: 'Wants a quote',
  contactDate: '2026-06-10T14:30:45.000Z', // 10:30:45 in New York
  createdAt: '2026-06-10T15:00:00.000Z',
  updatedAt: '2026-06-10T15:00:00.000Z',
  customer: { id: 'c1', firstName: 'Grace', lastName: 'Hopper', company: null },
};

describe('interaction form', () => {
  it('starts as a call, now, in the account time zone', () => {
    expect(emptyInteraction(TZ, now)).toEqual({
      type: 'CALL',
      date: '2026-06-15T12:00',
      summary: '',
      outcome: '',
    });
  });

  it('requires a summary and a real, past date', () => {
    const base = emptyInteraction(TZ, now);
    expect(validateInteraction({ ...base, summary: '  ' }, TZ, now)).toEqual({
      summary: 'Describe what happened',
    });
    expect(validateInteraction({ ...base, summary: 'x', date: '' }, TZ, now).date).toBe(
      'Enter the date and time it happened',
    );
    expect(
      validateInteraction({ ...base, summary: 'x', date: '2026-06-15T13:00' }, TZ, now).date,
    ).toBe("Can't be in the future");
    // A couple of minutes ahead is clock skew, not the future.
    expect(
      validateInteraction({ ...base, summary: 'x', date: '2026-06-15T12:03' }, TZ, now),
    ).toEqual({});
    expect(
      validateInteraction({ ...base, summary: 'x', date: '1899-12-31T10:00' }, TZ, now).date,
    ).toBe('Must be after 1900');
  });

  it('limits the summary and outcome lengths', () => {
    const base = {
      ...emptyInteraction(TZ, now),
      summary: 'x'.repeat(2001),
      outcome: 'y'.repeat(1001),
    };
    expect(validateInteraction(base, TZ, now)).toEqual({
      summary: 'Keep the summary to 2000 characters or fewer',
      outcome: 'Keep the outcome to 1000 characters or fewer',
    });
  });

  it('builds a create request with the date as an instant', () => {
    expect(
      toCreateInteraction(
        { type: 'EMAIL', date: '2026-06-15T09:15', summary: ' Sent prices ', outcome: '' },
        TZ,
      ),
    ).toEqual({ type: 'EMAIL', summary: 'Sent prices', contactDate: '2026-06-15T13:15:00.000Z' });
  });

  it('sends only what changed when editing', () => {
    const values = valuesFromEntry(entry, TZ);
    expect(values.date).toBe('2026-06-10T10:30');
    expect(toUpdateInteraction(values, entry, TZ)).toBeNull(); // seconds aren't a change

    expect(toUpdateInteraction({ ...values, outcome: '', type: 'CALL' }, entry, TZ)).toEqual({
      type: 'CALL',
      outcome: null,
    });
    expect(toUpdateInteraction({ ...values, date: '2026-06-09T10:30' }, entry, TZ)).toEqual({
      contactDate: '2026-06-09T14:30:00.000Z',
    });
  });
});
