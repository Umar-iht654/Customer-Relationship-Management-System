import { useCallback, useMemo } from 'react';
import type { CustomerListParams, CustomerSource, CustomerStatus } from '../../api/types.ts';
import { useSearchParamsState } from '../../lib/useSearchParamsState.ts';
import { isSource, isStatus } from './labels.ts';

/** The sort choices offered in the UI, each a sort field + direction the API supports. */
export const SORT_OPTIONS = {
  newest: { label: 'Newest first', sort: 'createdAt', order: 'desc' },
  oldest: { label: 'Oldest first', sort: 'createdAt', order: 'asc' },
  updated: { label: 'Recently updated', sort: 'updatedAt', order: 'desc' },
  'name-asc': { label: 'Name (A–Z)', sort: 'name', order: 'asc' },
  'name-desc': { label: 'Name (Z–A)', sort: 'name', order: 'desc' },
  company: { label: 'Company (A–Z)', sort: 'company', order: 'asc' },
  stage: { label: 'Pipeline stage', sort: 'status', order: 'asc' },
} as const satisfies Record<
  string,
  {
    label: string;
    sort: NonNullable<CustomerListParams['sort']>;
    order: NonNullable<CustomerListParams['order']>;
  }
>;
export type SortKey = keyof typeof SORT_OPTIONS;
const DEFAULT_SORT: SortKey = 'newest';
export const PAGE_SIZE = 20;

const isSortKey = (value: string | null): value is SortKey => !!value && value in SORT_OPTIONS;

/** Active customers, or the trash (deleted customers, which can be restored). */
export type CustomerView = 'active' | 'trash';

export interface CustomerFilters {
  view: CustomerView;
  q: string;
  status: CustomerStatus | null;
  source: CustomerSource | null;
  sort: SortKey;
  page: number;
}

/**
 * The customer list's search, filters, sort and page, kept in the URL so a filtered view
 * survives a reload, can be bookmarked, and works with the back button. Invalid values in
 * a hand-edited URL fall back to the defaults.
 */
export function useCustomerFilters() {
  const [searchParams, setSearchParams] = useSearchParamsState();

  const filters = useMemo<CustomerFilters>(() => {
    const status = searchParams.get('status');
    const source = searchParams.get('source');
    const sort = searchParams.get('sort');
    const page = Number(searchParams.get('page'));
    return {
      view: searchParams.get('view') === 'trash' ? 'trash' : 'active',
      q: searchParams.get('q') ?? '',
      status: isStatus(status) ? status : null,
      source: isSource(source) ? source : null,
      sort: isSortKey(sort) ? sort : DEFAULT_SORT,
      page: Number.isInteger(page) && page > 1 ? page : 1,
    };
  }, [searchParams]);

  /** Changes some filters. Anything but the page itself sends you back to page 1. */
  const update = useCallback(
    (changes: Partial<CustomerFilters>) => {
      setSearchParams(
        (current) => {
          const next = new URLSearchParams(current);
          for (const [key, value] of Object.entries(changes)) {
            const isDefault =
              value === null ||
              value === '' ||
              (key === 'sort' && value === DEFAULT_SORT) ||
              (key === 'view' && value === 'active') ||
              (key === 'page' && value === 1);
            if (isDefault) next.delete(key);
            else next.set(key, String(value));
          }
          if (!('page' in changes)) next.delete('page');
          return next;
        },
        // Paging and switching view are navigation (Back undoes them); typing in search
        // and changing filters replace the entry so they don't flood the history.
        { replace: !('page' in changes || 'view' in changes) },
      );
    },
    [setSearchParams],
  );

  /** Clears search and filters, staying in the current view. */
  const clear = useCallback(
    () =>
      setSearchParams(
        (current) => new URLSearchParams(current.get('view') === 'trash' ? { view: 'trash' } : {}),
        { replace: true },
      ),
    [setSearchParams],
  );

  const params: CustomerListParams = {
    ...(filters.q.trim() && { q: filters.q.trim() }),
    ...(filters.status && { status: filters.status }),
    ...(filters.source && { source: filters.source }),
    ...(filters.view === 'trash' && { deleted: 'true' }),
    sort: SORT_OPTIONS[filters.sort].sort,
    order: SORT_OPTIONS[filters.sort].order,
    page: filters.page,
    pageSize: PAGE_SIZE,
  };
  const isFiltered = !!(filters.q.trim() || filters.status || filters.source);

  return { filters, params, isFiltered, update, clear };
}
