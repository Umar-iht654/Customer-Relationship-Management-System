import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useSearchParams } from 'react-router';
import type { DashboardPeriodKey } from '../../api/types.ts';
import {
  dashboardKeys,
  fetchContactStats,
  fetchCustomerStats,
  fetchRecentActivity,
} from './api.ts';

export const PERIODS = [
  { value: '7d', label: '7D', title: 'Last 7 days', previous: 'previous 7 days' },
  { value: '30d', label: '30D', title: 'Last 30 days', previous: 'previous 30 days' },
  { value: '12w', label: '12W', title: 'Last 12 weeks', previous: 'previous 12 weeks' },
  { value: '12m', label: '12M', title: 'Last 12 months', previous: 'previous 12 months' },
] as const satisfies readonly {
  value: DashboardPeriodKey;
  label: string;
  title: string;
  /** For comparisons: "vs previous 30 days". */
  previous: string;
}[];
const DEFAULT_PERIOD = PERIODS[1]; // last 30 days

/** The reporting period, kept in the URL (?period=12w) so it survives a reload. */
export function usePeriod() {
  const [searchParams, setSearchParams] = useSearchParams();
  const fromUrl = searchParams.get('period');
  const period = PERIODS.find((p) => p.value === fromUrl) ?? DEFAULT_PERIOD;
  const setPeriod = (value: DashboardPeriodKey) =>
    setSearchParams(value === DEFAULT_PERIOD.value ? {} : { period: value }, { replace: true });
  return [period, setPeriod] as const;
}

// Changing period keeps the previous numbers on screen (dimmed) until the new ones arrive.

export function useCustomerStats(period: DashboardPeriodKey) {
  return useQuery({
    queryKey: dashboardKeys.customers(period),
    queryFn: ({ signal }) => fetchCustomerStats(period, signal),
    placeholderData: keepPreviousData,
  });
}

export function useContactStats(period: DashboardPeriodKey) {
  return useQuery({
    queryKey: dashboardKeys.contacts(period),
    queryFn: ({ signal }) => fetchContactStats(period, signal),
    placeholderData: keepPreviousData,
  });
}

export function useRecentActivity() {
  return useQuery({
    queryKey: dashboardKeys.activity(),
    queryFn: ({ signal }) => fetchRecentActivity(signal),
  });
}
