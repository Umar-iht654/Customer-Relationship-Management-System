import type { Reminder } from '../../api/types.ts';
import { addDays, toZonedDate } from '../../lib/timezone.ts';

/**
 * Where a reminder stands, as the API defines its views (in the account time zone):
 * an open reminder due earlier today is overdue, not "today".
 */
export type ReminderStatus = 'overdue' | 'today' | 'upcoming' | 'completed';

export function reminderStatus(
  reminder: Pick<Reminder, 'dueDate' | 'completed'>,
  now: Date,
  timeZone: string,
): ReminderStatus {
  if (reminder.completed) return 'completed';
  const due = new Date(reminder.dueDate);
  if (due < now) return 'overdue';
  return toZonedDate(due, timeZone) === toZonedDate(now, timeZone) ? 'today' : 'upcoming';
}

export const STATUS_LABELS: Record<ReminderStatus, string> = {
  overdue: 'Overdue',
  today: 'Due today',
  upcoming: 'Upcoming',
  completed: 'Completed',
};

const time = (iso: string, timeZone: string) =>
  new Intl.DateTimeFormat(undefined, { timeStyle: 'short', timeZone }).format(new Date(iso));

/**
 * When a reminder is due, in words where that's clearer: "Today, 4:00 PM",
 * "Tomorrow, 9:00 AM", "Yesterday, 2:30 PM", otherwise "Mon, 22 Jun, 9:00 AM" (with the
 * year when it isn't this year). In the account time zone.
 */
export function formatDue(iso: string, timeZone: string, now: Date): string {
  const day = toZonedDate(iso, timeZone);
  const today = toZonedDate(now, timeZone);
  if (day === today) return `Today, ${time(iso, timeZone)}`;
  if (day === addDays(today, 1)) return `Tomorrow, ${time(iso, timeZone)}`;
  if (day === addDays(today, -1)) return `Yesterday, ${time(iso, timeZone)}`;
  return new Intl.DateTimeFormat(undefined, {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    ...(day.slice(0, 4) !== today.slice(0, 4) && { year: 'numeric' }),
    hour: 'numeric',
    minute: '2-digit',
    timeZone,
  }).format(new Date(iso));
}

/** A shortcut for the due date: a label and the datetime-local value it sets. */
export interface QuickPick {
  label: string;
  value: string;
}

const MORNING = 'T09:00';

/**
 * Common follow-up times, at 9am in the account time zone: tomorrow, next Monday (the
 * Monday after this week's), and in a week.
 */
export function quickPicks(now: Date, timeZone: string): QuickPick[] {
  const today = toZonedDate(now, timeZone);
  const weekday = new Date(`${today}T00:00:00Z`).getUTCDay(); // 0 = Sunday
  const untilMonday = (8 - weekday) % 7 || 7;
  return [
    { label: 'Tomorrow', value: addDays(today, 1) + MORNING },
    { label: 'Next Monday', value: addDays(today, untilMonday) + MORNING },
    { label: 'In a week', value: addDays(today, 7) + MORNING },
  ];
}
