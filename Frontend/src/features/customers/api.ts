import { api, unwrap } from '../../api/client.ts';
import type { CustomerListParams } from '../../api/types.ts';

/**
 * Query keys for customer data, from broad to specific, so related caches can be
 * invalidated together: `invalidateQueries({ queryKey: customerKeys.lists() })`.
 */
export const customerKeys = {
  all: ['customers'] as const,
  lists: () => [...customerKeys.all, 'list'] as const,
  list: (params: CustomerListParams) => [...customerKeys.lists(), params] as const,
  details: () => [...customerKeys.all, 'detail'] as const,
  detail: (id: string) => [...customerKeys.details(), id] as const,
};

export function fetchCustomers(params: CustomerListParams, signal?: AbortSignal) {
  return unwrap(api.GET('/customers', { params: { query: params }, signal }));
}
