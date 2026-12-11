import { api, unwrap } from '../../api/client.ts';
import type { DashboardPeriodKey } from '../../api/types.ts';

export const RECENT_ACTIVITY_LIMIT = 8;

export const dashboardKeys = {
  all: ['dashboard'] as const,
  customers: (period: DashboardPeriodKey) => [...dashboardKeys.all, 'customers', period] as const,
  contacts: (period: DashboardPeriodKey) => [...dashboardKeys.all, 'contacts', period] as const,
  activity: () => [...dashboardKeys.all, 'activity'] as const,
};

export async function fetchCustomerStats(period: DashboardPeriodKey, signal?: AbortSignal) {
  const { data } = await unwrap(
    api.GET('/dashboard/customers', { params: { query: { period } }, signal }),
  );
  return data;
}

export async function fetchContactStats(period: DashboardPeriodKey, signal?: AbortSignal) {
  const { data } = await unwrap(
    api.GET('/dashboard/contact-history', { params: { query: { period } }, signal }),
  );
  return data;
}

export async function fetchRecentActivity(signal?: AbortSignal) {
  const { data } = await unwrap(
    api.GET('/dashboard/activity', {
      params: { query: { limit: RECENT_ACTIVITY_LIMIT } },
      signal,
    }),
  );
  return data;
}
