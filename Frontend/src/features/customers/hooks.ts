import { keepPreviousData, useQuery } from '@tanstack/react-query';
import type { CustomerListParams } from '../../api/types.ts';
import { customerKeys, fetchCustomers } from './api.ts';

/** One page of customers. Keeps showing the previous page while the next one loads. */
export function useCustomers(params: CustomerListParams = {}) {
  return useQuery({
    queryKey: customerKeys.list(params),
    queryFn: ({ signal }) => fetchCustomers(params, signal),
    placeholderData: keepPreviousData,
  });
}
