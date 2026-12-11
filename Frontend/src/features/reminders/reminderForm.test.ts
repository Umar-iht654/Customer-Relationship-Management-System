import { describe, expect, it } from 'vitest';
import type { Reminder } from '../../api/types.ts';
import {
  emptyReminder,
  toCreateReminder,
  toUpdateReminder,
  validateReminder,
  valuesFromReminder,
} from './reminderForm.ts';

const LONDON = 'Europe/London';

const reminder: Reminder = {
  id: 'r1',
  customerId: 'c1',
  title: 'Call back',
  dueDate: '2026-06-16T08:00:00.000Z', // 09:00 in London (BST)
  completed: false,
  createdAt: '2026-06-01T09:00:00.000Z',
  updatedAt: '2026-06-01T09:00:00.000Z',
  customer: { id: 'c1', firstName: 'Grace', lastName: 'Hopper', company: null },
};

describe('reminder form', () => {
  it('starts with the customer given and a due date of tomorrow at 9am', () => {
    expect(emptyReminder(LONDON, 'c1', new Date('2026-06-15T10:00:00Z'))).toEqual({
      customerId: 'c1',
      title: '',
      due: '2026-06-16T09:00',
    });
  });

  it('requires a customer, a title (up to 200 characters) and a valid due date', () => {
    expect(validateReminder({ customerId: '', title: '  ', due: '' }, LONDON)).toEqual({
      customerId: 'Choose a customer',
      title: 'Enter what to follow up on',
      due: 'Choose when it’s due',
    });
    expect(
      validateReminder(
        { customerId: 'c1', title: 'x'.repeat(201), due: '2026-02-31T09:00' },
        LONDON,
      ),
    ).toEqual({
      title: 'Keep it under 200 characters',
      due: 'Enter a valid date and time',
    });
    expect(
      validateReminder({ customerId: 'c1', title: 'Ok', due: '2026-06-16T09:00' }, LONDON),
    ).toEqual({});
  });

  it('sends the due time as an instant, read in the account time zone', () => {
    expect(
      toCreateReminder({ customerId: 'c1', title: ' Call back ', due: '2026-06-16T09:00' }, LONDON),
    ).toEqual({ title: 'Call back', dueDate: '2026-06-16T08:00:00.000Z' });
    expect(
      toCreateReminder({ customerId: 'c1', title: 'x', due: '2026-12-16T09:00' }, LONDON).dueDate,
    ).toBe('2026-12-16T09:00:00.000Z'); // GMT in winter
  });

  it('edits send only what changed', () => {
    const values = valuesFromReminder(reminder, LONDON);
    expect(values.due).toBe('2026-06-16T09:00');
    expect(toUpdateReminder(values, reminder, LONDON)).toEqual({});
    expect(toUpdateReminder({ ...values, title: 'Email instead ' }, reminder, LONDON)).toEqual({
      title: 'Email instead',
    });
    expect(toUpdateReminder({ ...values, due: '2026-06-17T10:30' }, reminder, LONDON)).toEqual({
      dueDate: '2026-06-17T09:30:00.000Z',
    });
  });
});
