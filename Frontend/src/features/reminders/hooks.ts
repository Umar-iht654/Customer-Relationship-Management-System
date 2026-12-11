import {
  keepPreviousData,
  type QueryClient,
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import { getErrorMessage } from '../../api/errors.ts';
import type {
  CreateReminderRequest,
  Reminder,
  ReminderView,
  UpdateReminderRequest,
} from '../../api/types.ts';
import { useToast } from '../../components/feedback/toast.ts';
import {
  createReminder,
  deleteReminder,
  fetchReminderCounts,
  fetchRemindersPage,
  reminderKeys,
  updateReminder,
} from './api.ts';

/**
 * Reminders in a view, a page at a time. Which bucket a reminder is in moves with the
 * clock (due today becomes overdue), so these refresh every few minutes too.
 */
export function useReminders(view: ReminderView, customerId?: string, enabled = true) {
  return useInfiniteQuery({
    queryKey: reminderKeys.list(view, customerId),
    queryFn: ({ pageParam, signal }) => fetchRemindersPage(view, customerId, pageParam, signal),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (lastPage) =>
      lastPage.meta.hasMore ? (lastPage.meta.nextCursor ?? undefined) : undefined,
    enabled,
    refetchInterval: 5 * 60_000,
    // Switching tabs keeps the previous list on screen (dimmed) until the new one arrives,
    // but only for the same customer's reminders.
    placeholderData: (previous, previousQuery) =>
      previousQuery?.queryKey[3] === (customerId ?? null) ? keepPreviousData(previous) : undefined,
  });
}

export function useReminderCounts(customerId?: string) {
  return useQuery({
    queryKey: reminderKeys.counts(customerId),
    queryFn: ({ signal }) => fetchReminderCounts(customerId, signal),
    refetchInterval: 5 * 60_000,
  });
}

/** Any reminder change can move reminders between views and counts, everywhere. */
export function invalidateReminderData(queryClient: QueryClient) {
  return queryClient.invalidateQueries({ queryKey: reminderKeys.all });
}

export function useCreateReminder() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ customerId, body }: { customerId: string; body: CreateReminderRequest }) =>
      createReminder(customerId, body),
    onSuccess: () => invalidateReminderData(queryClient),
  });
}

export function useUpdateReminder() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, changes }: { id: string; changes: UpdateReminderRequest }) =>
      updateReminder(id, changes),
    onSuccess: () => invalidateReminderData(queryClient),
  });
}

/**
 * Completes or reopens a reminder, with an "Undo" on completion (in the mutation's own
 * callbacks, so it still shows once the row has left the list).
 */
export function useToggleReminder() {
  const queryClient = useQueryClient();
  const toast = useToast();
  const mutation = useMutation({
    mutationFn: ({ reminder, completed }: { reminder: Reminder; completed: boolean }) =>
      updateReminder(reminder.id, { completed }),
    onSuccess: async (_saved, { reminder, completed }) => {
      if (completed) {
        toast({
          title: 'Reminder completed',
          description: reminder.title,
          action: {
            label: 'Undo',
            onClick: () => mutation.mutate({ reminder, completed: false }),
          },
        });
      } else {
        toast({ title: 'Reminder reopened', description: reminder.title });
      }
      await invalidateReminderData(queryClient);
    },
    onError: (error, { completed }) =>
      toast({
        tone: 'error',
        title: completed ? "Couldn't complete the reminder" : "Couldn't reopen the reminder",
        description: getErrorMessage(error),
      }),
  });
  return mutation;
}

export function useDeleteReminder() {
  const queryClient = useQueryClient();
  const toast = useToast();
  return useMutation({
    mutationFn: (reminder: Reminder) => deleteReminder(reminder.id),
    onSuccess: async () => {
      toast({ title: 'Reminder deleted' });
      await invalidateReminderData(queryClient);
    },
  });
}
