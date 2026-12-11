import type { InfiniteData } from '@tanstack/react-query';
import type { Customer } from '../../api/types.ts';
import type { ColumnPage } from './api.ts';

/**
 * Pure updates to one column's cached pages, for moving a card before the API confirms it.
 * Each keeps `meta.total` (the column's count) in step.
 */
type Column = InfiniteData<ColumnPage>;

const withTotal = (page: ColumnPage, delta: number): ColumnPage => ({
  ...page,
  meta: { ...page.meta, total: Math.max(0, page.meta.total + delta) },
});

/** The column without this customer (unchanged if they aren't in it). */
export function removeCard(column: Column, customerId: string): Column {
  const found = column.pages.some((page) => page.data.some((c) => c.id === customerId));
  if (!found) return column;
  return {
    ...column,
    pages: column.pages.map((page) =>
      withTotal({ ...page, data: page.data.filter((c) => c.id !== customerId) }, -1),
    ),
  };
}

/**
 * The column with this customer at the top: the board is ordered by most recently updated,
 * and a move is an update. (Unchanged if they're already there.)
 */
export function addCard(column: Column, customer: Customer): Column {
  if (column.pages.some((page) => page.data.some((c) => c.id === customer.id))) return column;
  return {
    ...column,
    pages: column.pages.map((page, index) =>
      withTotal(index === 0 ? { ...page, data: [customer, ...page.data] } : page, 1),
    ),
  };
}

/** The number of customers in a column (all of them, not just the pages loaded). */
export const columnTotal = (column: Column | undefined) => column?.pages[0]?.meta.total;
