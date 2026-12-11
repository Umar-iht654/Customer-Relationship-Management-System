import {
  keepPreviousData,
  type QueryClient,
  useInfiniteQuery,
  useMutation,
  useQueryClient,
} from '@tanstack/react-query';
import type {
  ContactHistoryEntry,
  CreateContactHistoryRequest,
  UpdateContactHistoryRequest,
} from '../../api/types.ts';
import { invalidateCustomerData } from '../customers/hooks.ts';
import {
  contactHistoryKeys,
  deleteInteraction,
  fetchTimelinePage,
  recordInteraction,
  type TimelineFilters,
  updateInteraction,
} from './api.ts';

/**
 * A customer's interactions, a page at a time (`fetchNextPage` while `hasNextPage`).
 * Changing filters keeps the previous results on screen until the new ones arrive.
 */
export function useTimeline(customerId: string, filters: TimelineFilters, enabled = true) {
  return useInfiniteQuery({
    queryKey: contactHistoryKeys.timeline(customerId, filters),
    queryFn: ({ pageParam, signal }) => fetchTimelinePage(customerId, filters, pageParam, signal),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (lastPage) =>
      lastPage.meta.hasMore ? (lastPage.meta.nextCursor ?? undefined) : undefined,
    enabled,
    // Only the same customer's: never show one person's history on another's profile.
    placeholderData: (previous, previousQuery) =>
      previousQuery?.queryKey[2] === customerId ? keepPreviousData(previous) : undefined,
  });
}

/**
 * After an interaction changes: refetch the timelines, the customers (their activity feeds
 * into follow-up and "most contacted") and every dashboard statistic.
 */
export function invalidateInteractionData(queryClient: QueryClient) {
  return Promise.all([
    queryClient.invalidateQueries({ queryKey: contactHistoryKeys.all }),
    invalidateCustomerData(queryClient),
  ]);
}

export function useRecordInteraction(customerId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: CreateContactHistoryRequest) => recordInteraction(customerId, body),
    onSuccess: () => invalidateInteractionData(queryClient),
  });
}

export function useUpdateInteraction() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, changes }: { id: string; changes: UpdateContactHistoryRequest }) =>
      updateInteraction(id, changes),
    onSuccess: () => invalidateInteractionData(queryClient),
  });
}

export function useDeleteInteraction() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (entry: ContactHistoryEntry) => deleteInteraction(entry.id),
    onSuccess: () => invalidateInteractionData(queryClient),
  });
}
