import { useCallback, useMemo } from 'react';
import type { ContactType } from '../../api/types.ts';
import { addDays, fromZonedInput } from '../../lib/timezone.ts';
import { useSearchParamsState } from '../../lib/useSearchParamsState.ts';
import type { TimelineFilters } from './api.ts';
import { CONTACT_TYPE_KEYS, isContactType } from './labels.ts';

export interface TimelineFilterState {
  /** Empty = all types. */
  types: ContactType[];
  /** "YYYY-MM-DD" days in the account time zone, inclusive; empty = no limit. */
  from: string;
  to: string;
  order: 'desc' | 'asc';
}

const isDay = (value: string | null): value is string =>
  !!value && /^\d{4}-\d{2}-\d{2}$/.test(value) && fromZonedInput(value, 'UTC') !== null;

/**
 * A customer's timeline filters, kept in the URL (?type=CALL,EMAIL&from=…&to=…&order=asc)
 * so they survive a reload. Invalid values in a hand-edited URL are ignored.
 */
export function useTimelineFilters(timeZone: string) {
  const [searchParams, setSearchParams] = useSearchParamsState();

  const filters = useMemo(() => filtersFrom(searchParams), [searchParams]);

  const update = useCallback(
    (changes: Partial<TimelineFilterState>) =>
      setSearchParams(
        (current) => {
          const next = new URLSearchParams(current);
          const merged = { ...filtersFrom(current), ...changes };
          const set = (key: string, value: string) =>
            value ? next.set(key, value) : next.delete(key);
          // Standard order, so the same filter always gives the same URL.
          set('type', CONTACT_TYPE_KEYS.filter((t) => merged.types.includes(t)).join(','));
          set('from', merged.from);
          set('to', merged.to);
          set('order', merged.order === 'asc' ? 'asc' : '');
          return next;
        },
        { replace: true },
      ),
    [setSearchParams],
  );

  const clear = useCallback(() => update({ types: [], from: '', to: '' }), [update]);

  const rangeError =
    filters.from && filters.to && filters.from > filters.to
      ? "The start date can't be after the end date"
      : undefined;

  // The API takes instants: the start of `from`, and the start of the day after `to`
  // (its `to` is exclusive), both in the account time zone.
  const apiFilters: TimelineFilters = {
    ...(filters.types.length > 0 && { type: filters.types.join(',') }),
    ...(filters.from && { from: fromZonedInput(filters.from, timeZone)!.toISOString() }),
    ...(filters.to && { to: fromZonedInput(addDays(filters.to, 1), timeZone)!.toISOString() }),
    order: filters.order,
  };

  const isFiltered = filters.types.length > 0 || !!filters.from || !!filters.to;
  return { filters, apiFilters, isFiltered, rangeError, update, clear };
}

function filtersFrom(params: URLSearchParams): TimelineFilterState {
  const types = (params.get('type') ?? '').split(',').filter(isContactType);
  const from = params.get('from');
  const to = params.get('to');
  return {
    // In the standard order, without repeats, so equal filters share a cache entry.
    types: CONTACT_TYPE_KEYS.filter((type) => types.includes(type)),
    from: isDay(from) ? from : '',
    to: isDay(to) ? to : '',
    order: params.get('order') === 'asc' ? 'asc' : 'desc',
  };
}
