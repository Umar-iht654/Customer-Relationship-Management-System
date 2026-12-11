import {
  keepPreviousData,
  type QueryClient,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import type {
  Customer,
  CustomerListParams,
  CustomerStatus,
  UpdateCustomerRequest,
} from '../../api/types.ts';
import { dashboardKeys } from '../dashboard/api.ts';
import {
  createCustomer,
  customerKeys,
  deleteCustomer,
  fetchCustomers,
  fetchCustomersByEmail,
  updateCustomer,
} from './api.ts';
import { isValidEmail, normalizeEmail } from './customerForm.ts';

/** One page of customers. Keeps showing the previous page while the next one loads. */
export function useCustomers(params: CustomerListParams = {}) {
  return useQuery({
    queryKey: customerKeys.list(params),
    queryFn: ({ signal }) => fetchCustomers(params, signal),
    placeholderData: keepPreviousData,
  });
}

/**
 * After any change to a customer: refetch every customer list (active, trash, filtered
 * pages, email lookups) and every dashboard statistic, so all views agree.
 */
export function invalidateCustomerData(queryClient: QueryClient) {
  return Promise.all([
    queryClient.invalidateQueries({ queryKey: customerKeys.all }),
    queryClient.invalidateQueries({ queryKey: dashboardKeys.all }),
  ]);
}

export function useCreateCustomer() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: createCustomer,
    onSuccess: () => invalidateCustomerData(queryClient),
  });
}

export function useUpdateCustomer() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, changes }: { id: string; changes: UpdateCustomerRequest }) =>
      updateCustomer(id, changes),
    onSuccess: () => invalidateCustomerData(queryClient),
  });
}

type CustomerPage = Awaited<ReturnType<typeof fetchCustomers>>;

/**
 * Moves a customer to another pipeline stage. The lists update immediately (optimistic)
 * and roll back if the API refuses; then everything is refetched.
 */
export function useChangeCustomerStatus() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ customer, status }: { customer: Customer; status: CustomerStatus }) =>
      updateCustomer(customer.id, { status }),
    onMutate: async ({ customer, status }) => {
      await queryClient.cancelQueries({ queryKey: customerKeys.lists() });
      const previous = queryClient.getQueriesData<CustomerPage>({ queryKey: customerKeys.lists() });
      queryClient.setQueriesData<CustomerPage>(
        { queryKey: customerKeys.lists() },
        (page) =>
          page && {
            ...page,
            data: page.data.map((c) => (c.id === customer.id ? { ...c, status } : c)),
          },
      );
      return { previous };
    },
    onError: (_error, _variables, context) => {
      for (const [key, page] of context?.previous ?? []) queryClient.setQueryData(key, page);
    },
    onSettled: () => invalidateCustomerData(queryClient),
  });
}

export function useDeleteCustomer() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (customer: Customer) => deleteCustomer(customer.id),
    onSuccess: () => invalidateCustomerData(queryClient),
  });
}

const EMAIL_CHECK_DELAY_MS = 400;

/**
 * Other active customers already using `email`, checked once typing pauses. Duplicates
 * are allowed (people can share an inbox), so this is a heads-up, not an error.
 * `excludeId` leaves out the customer being edited.
 */
export function useDuplicateEmailCheck(email: string, excludeId?: string) {
  const normalized = normalizeEmail(email);
  const [checked, setChecked] = useState(normalized);
  useEffect(() => {
    const timer = setTimeout(() => setChecked(normalized), EMAIL_CHECK_DELAY_MS);
    return () => clearTimeout(timer);
  }, [normalized]);

  const enabled = checked === normalized && isValidEmail(checked);
  const query = useQuery({
    queryKey: customerKeys.byEmail(checked),
    queryFn: ({ signal }) => fetchCustomersByEmail(checked, signal),
    enabled,
    staleTime: 30_000,
  });

  if (!enabled) return [];
  return (query.data ?? []).filter((customer) => customer.id !== excludeId);
}
