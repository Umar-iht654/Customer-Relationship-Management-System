import type { CreateReminderRequest, Reminder, UpdateReminderRequest } from '../../api/types.ts';
import { fromZonedInput, toZonedInput } from '../../lib/timezone.ts';
import { quickPicks } from './reminderTime.ts';

/**
 * The reminder form, as plain values and rules mirroring the API
 * (Backend/src/modules/reminders/reminder.schemas.ts). `due` is a datetime-local value in
 * the account time zone.
 */
export interface ReminderFormValues {
  customerId: string;
  title: string;
  due: string;
}

export type ReminderField = keyof ReminderFormValues;
export type ReminderErrors = Partial<Record<ReminderField, string>>;

export const TITLE_MAX = 200;

/** A new reminder: for `customerId` if known, due tomorrow at 9am. */
export function emptyReminder(
  timeZone: string,
  customerId = '',
  now = new Date(),
): ReminderFormValues {
  return { customerId, title: '', due: quickPicks(now, timeZone)[0]!.value };
}

export function valuesFromReminder(reminder: Reminder, timeZone: string): ReminderFormValues {
  return {
    customerId: reminder.customerId,
    title: reminder.title,
    due: toZonedInput(reminder.dueDate, timeZone),
  };
}

export function validateReminder(values: ReminderFormValues, timeZone: string): ReminderErrors {
  const errors: ReminderErrors = {};
  if (!values.customerId) errors.customerId = 'Choose a customer';
  const title = values.title.trim();
  if (!title) errors.title = 'Enter what to follow up on';
  else if (title.length > TITLE_MAX) errors.title = `Keep it under ${TITLE_MAX} characters`;
  if (!values.due) errors.due = 'Choose when it’s due';
  else if (!fromZonedInput(values.due, timeZone)) errors.due = 'Enter a valid date and time';
  return errors;
}

export function toCreateReminder(
  values: ReminderFormValues,
  timeZone: string,
): CreateReminderRequest {
  return {
    title: values.title.trim(),
    dueDate: fromZonedInput(values.due, timeZone)!.toISOString(),
  };
}

/** Only the fields that changed; empty if nothing did. */
export function toUpdateReminder(
  values: ReminderFormValues,
  reminder: Reminder,
  timeZone: string,
): UpdateReminderRequest {
  const changes: UpdateReminderRequest = {};
  const title = values.title.trim();
  if (title !== reminder.title) changes.title = title;
  const due = fromZonedInput(values.due, timeZone)!;
  if (due.getTime() !== new Date(reminder.dueDate).getTime()) changes.dueDate = due.toISOString();
  return changes;
}
