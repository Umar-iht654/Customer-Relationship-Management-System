import { api, unwrap } from '../../api/client.ts';
import type {
  CreateReminderRequest,
  Reminder,
  ReminderView,
  UpdateReminderRequest,
} from '../../api/types.ts';

export const REMINDERS_PAGE_SIZE = 25;

export const reminderKeys = {
  all: ['reminders'] as const,
  lists: () => [...reminderKeys.all, 'list'] as const,
  list: (view: ReminderView, customerId?: string) =>
    [...reminderKeys.lists(), view, customerId ?? null] as const,
  counts: (customerId?: string) => [...reminderKeys.all, 'counts', customerId ?? null] as const,
};

/** One page of reminders in a view, across customers or for one customer. */
export function fetchRemindersPage(
  view: ReminderView,
  customerId: string | undefined,
  cursor: string | undefined,
  signal?: AbortSignal,
) {
  return unwrap(
    api.GET('/reminders', {
      params: {
        query: {
          view,
          limit: REMINDERS_PAGE_SIZE,
          ...(customerId && { customerId }),
          ...(cursor && { cursor }),
        },
      },
      signal,
    }),
  );
}

/** How many reminders are overdue, due today, upcoming and completed. */
export async function fetchReminderCounts(customerId?: string, signal?: AbortSignal) {
  const { data } = await unwrap(
    api.GET('/reminders/counts', {
      params: { query: customerId ? { customerId } : {} },
      signal,
    }),
  );
  return data;
}

export async function createReminder(
  customerId: string,
  body: CreateReminderRequest,
): Promise<Reminder> {
  const { data } = await unwrap(
    api.POST('/customers/{customerId}/reminders', { params: { path: { customerId } }, body }),
  );
  return data;
}

export async function updateReminder(id: string, body: UpdateReminderRequest): Promise<Reminder> {
  const { data } = await unwrap(api.PATCH('/reminders/{id}', { params: { path: { id } }, body }));
  return data;
}

/** Removes a reminder. The API has no way to bring it back. */
export async function deleteReminder(id: string): Promise<void> {
  await unwrap(api.DELETE('/reminders/{id}', { params: { path: { id } } }));
}
