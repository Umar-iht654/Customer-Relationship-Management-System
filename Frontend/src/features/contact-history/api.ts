import { api, unwrap } from '../../api/client.ts';
import type {
  ContactHistoryEntry,
  CreateContactHistoryRequest,
  TimelineParams,
  UpdateContactHistoryRequest,
} from '../../api/types.ts';

export const TIMELINE_PAGE_SIZE = 20;

/** Filters for one customer's timeline (everything but paging). */
export type TimelineFilters = Omit<TimelineParams, 'cursor' | 'limit'>;

export const contactHistoryKeys = {
  all: ['contact-history'] as const,
  timelines: () => [...contactHistoryKeys.all, 'timeline'] as const,
  timeline: (customerId: string, filters: TimelineFilters) =>
    [...contactHistoryKeys.timelines(), customerId, filters] as const,
};

/** One page of a customer's interactions, newest first unless `order: 'asc'`. */
export function fetchTimelinePage(
  customerId: string,
  filters: TimelineFilters,
  cursor: string | undefined,
  signal?: AbortSignal,
) {
  return unwrap(
    api.GET('/customers/{customerId}/contact-history', {
      params: {
        path: { customerId },
        query: { ...filters, limit: TIMELINE_PAGE_SIZE, ...(cursor && { cursor }) },
      },
      signal,
    }),
  );
}

export async function recordInteraction(
  customerId: string,
  body: CreateContactHistoryRequest,
): Promise<ContactHistoryEntry> {
  const { data } = await unwrap(
    api.POST('/customers/{customerId}/contact-history', {
      params: { path: { customerId } },
      body,
    }),
  );
  return data;
}

export async function updateInteraction(
  id: string,
  body: UpdateContactHistoryRequest,
): Promise<ContactHistoryEntry> {
  const { data } = await unwrap(
    api.PATCH('/contact-history/{id}', { params: { path: { id } }, body }),
  );
  return data;
}

/** Removes an interaction from the timeline. The API has no way to bring it back. */
export async function deleteInteraction(id: string): Promise<void> {
  await unwrap(api.DELETE('/contact-history/{id}', { params: { path: { id } } }));
}
