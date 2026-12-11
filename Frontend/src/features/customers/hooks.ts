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
import { noteKeys } from '../notes/api.ts';
import { reminderKeys } from '../reminders/api.ts';
import {
  createCustomer,
  customerKeys,
  deleteCustomer,
  fetchCustomer,
  fetchCustomers,
  fetchCustomersByEmail,
  updateCustomer,
} from './api.ts';
import { isValidEmail, normalizeEmail } from './customerForm.ts';

type CustomerPage = Awaited<ReturnType<typeof fetchCustomers>>;

/** One page of customers. Keeps showing the previous page while the next one loads. */
export function useCustomers(params: CustomerListParams = {}) {
  return useQuery({
    queryKey: customerKeys.list(params),
    queryFn: ({ signal }) => fetchCustomers(params, signal),
    placeholderData: keepPreviousData,
  });
}

/**
 * One customer, for their profile. Shows straight away from any list already loaded, and
 * fetches the full, current record in the background.
 */
export function useCustomer(id: string) {
  const queryClient = useQueryClient();
  return useQuery<Customer, Error, Customer, ReturnType<typeof customerKeys.detail>>({
    queryKey: customerKeys.detail(id),
    queryFn: ({ signal }) => fetchCustomer(id, signal),
    placeholderData: () =>
      queryClient
        .getQueriesData<CustomerPage>({ queryKey: customerKeys.lists() })
        .flatMap(([, page]) => page?.data ?? [])
        .find((customer) => customer.id === id && !customer.deletedAt),
  });
}

/**
 * After any change to a customer: refetch every customer query (lists, trash, profiles,
 * email lookups), every dashboard statistic, and notes and reminders (a customer moved to
 * or restored from the trash takes its notes and reminders with it), so all views agree.
 * `except` skips one customer's profile: one just moved to the trash, whose page is being
 * left, would otherwise be refetched only to find it gone.
 */
export function invalidateCustomerData(queryClient: QueryClient, except?: { id: string }) {
  const skipped = except && JSON.stringify(customerKeys.detail(except.id));
  return Promise.all([
    queryClient.invalidateQueries({
      queryKey: customerKeys.all,
      predicate: (query) => JSON.stringify(query.queryKey) !== skipped,
    }),
    queryClient.invalidateQueries({ queryKey: dashboardKeys.all }),
    queryClient.invalidateQueries({ queryKey: noteKeys.all }),
    queryClient.invalidateQueries({ queryKey: reminderKeys.all }),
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
      // ...and their profile, if it's open.
      const detailKey = customerKeys.detail(customer.id);
      await queryClient.cancelQueries({ queryKey: detailKey });
      const previousDetail = queryClient.getQueryData<Customer>(detailKey);
      if (previousDetail) queryClient.setQueryData(detailKey, { ...previousDetail, status });
      return { previous, previousDetail };
    },
    onError: (_error, { customer }, context) => {
      for (const [key, page] of context?.previous ?? []) queryClient.setQueryData(key, page);
      if (context?.previousDetail) {
        queryClient.setQueryData(customerKeys.detail(customer.id), context.previousDetail);
      }
    },
    onSettled: () => invalidateCustomerData(queryClient),
  });
}

export function useDeleteCustomer() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (customer: Customer) => deleteCustomer(customer.id),
    // Their profile is now gone: don't refetch it (the page leaves for the list).
    onSuccess: (_result, customer) => invalidateCustomerData(queryClient, customer),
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
