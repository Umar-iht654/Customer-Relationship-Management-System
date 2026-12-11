import type { CustomerSource, CustomerStatus } from '../../api/types.ts';
import { customerKeys, fetchCustomers } from '../customers/api.ts';

export const COLUMN_PAGE_SIZE = 25;

/** What the board is narrowed to (the same for every column). */
export interface BoardFilters {
  q: string;
  source: CustomerSource | null;
}

/**
 * Board columns are cached under `customers` (so every customer change refreshes them via
 * `invalidateCustomerData`) but apart from `customers/list`: those hold single pages, these
 * hold paged (infinite) data, and the list updaters mustn't touch them.
 */
export const pipelineKeys = {
  all: [...customerKeys.all, 'board'] as const,
  column: (filters: BoardFilters, status: CustomerStatus) =>
    [...pipelineKeys.all, filters, status] as const,
};

/** One page of a stage's customers, most recently updated first. */
export function fetchColumnPage(
  status: CustomerStatus,
  filters: BoardFilters,
  page: number,
  signal?: AbortSignal,
) {
  return fetchCustomers(
    {
      status,
      ...(filters.q.trim() && { q: filters.q.trim() }),
      ...(filters.source && { source: filters.source }),
      sort: 'updatedAt',
      order: 'desc',
      page,
      pageSize: COLUMN_PAGE_SIZE,
    },
    signal,
  );
}

export type ColumnPage = Awaited<ReturnType<typeof fetchColumnPage>>;
