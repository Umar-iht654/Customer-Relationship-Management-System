import {
  type InfiniteData,
  keepPreviousData,
  useInfiniteQuery,
  useMutation,
  useQueryClient,
} from '@tanstack/react-query';
import { useCallback, useState } from 'react';
import { getErrorMessage } from '../../api/errors.ts';
import type { Customer, CustomerStatus } from '../../api/types.ts';
import { useToast } from '../../components/feedback/toast.ts';
import { customerKeys, updateCustomer } from '../customers/api.ts';
import { invalidateCustomerData } from '../customers/hooks.ts';
import { STATUS_LABELS } from '../customers/labels.ts';
import { type BoardFilters, type ColumnPage, fetchColumnPage, pipelineKeys } from './api.ts';
import { addCard, removeCard } from './boardCache.ts';

type Column = InfiniteData<ColumnPage>;

/** One stage's customers, a page at a time ("Load more"). */
export function useColumn(status: CustomerStatus, filters: BoardFilters) {
  return useInfiniteQuery({
    queryKey: pipelineKeys.column(filters, status),
    queryFn: ({ pageParam, signal }) => fetchColumnPage(status, filters, pageParam, signal),
    initialPageParam: 1,
    getNextPageParam: (last) =>
      last.meta.page < last.meta.totalPages ? last.meta.page + 1 : undefined,
    // While a new search loads, keep the cards on screen (dimmed) rather than blanking.
    placeholderData: keepPreviousData,
  });
}

interface Move {
  customer: Customer;
  to: CustomerStatus;
}

/**
 * Moves a customer to another stage through the existing API (`PATCH /customers/:id`).
 * The card moves at once; if the API refuses, it moves back and an error is shown. A
 * successful move offers Undo. Afterwards every customer view and statistic refreshes.
 */
export function useMoveCustomer() {
  const queryClient = useQueryClient();
  const toast = useToast();

  const mutation = useMutation({
    mutationFn: ({ customer, to }: Move) => updateCustomer(customer.id, { status: to }),
    onMutate: async ({ customer, to }) => {
      await queryClient.cancelQueries({ queryKey: pipelineKeys.all });
      const previous = queryClient.getQueriesData<Column>({ queryKey: pipelineKeys.all });
      const moved = { ...customer, status: to, updatedAt: new Date().toISOString() };
      for (const [key, column] of previous) {
        if (!column) continue;
        const status = key.at(-1);
        if (status === customer.status)
          queryClient.setQueryData(key, removeCard(column, customer.id));
        else if (status === to) queryClient.setQueryData(key, addCard(column, moved));
      }
      // The profile, if it's cached, shows the new stage straight away too.
      const detailKey = customerKeys.detail(customer.id);
      const previousDetail = queryClient.getQueryData<Customer>(detailKey);
      if (previousDetail) queryClient.setQueryData(detailKey, { ...previousDetail, status: to });
      return { previous, previousDetail };
    },
    onError: (error, { customer }, context) => {
      for (const [key, column] of context?.previous ?? []) queryClient.setQueryData(key, column);
      if (context?.previousDetail) {
        queryClient.setQueryData(customerKeys.detail(customer.id), context.previousDetail);
      }
      toast({
        tone: 'error',
        title: `Couldn't move ${customer.firstName} ${customer.lastName}`,
        description: getErrorMessage(error),
      });
    },
    onSuccess: (_result, { customer, to }) => {
      toast({
        title: `${customer.firstName} ${customer.lastName} moved to ${STATUS_LABELS[to]}`,
        action: {
          label: 'Undo',
          // Undo from wherever the card is now (it may have been moved again since).
          onClick: () =>
            mutation.mutate({
              customer: { ...customer, status: currentStage(queryClient, customer.id) ?? to },
              to: customer.status,
            }),
        },
      });
    },
    onSettled: () => invalidateCustomerData(queryClient),
  });

  const { mutate } = mutation;
  const move = useCallback(
    (customer: Customer, to: CustomerStatus) => {
      if (customer.status !== to) mutate({ customer, to });
    },
    [mutate],
  );
  return move;
}

/** The column a customer's card is in now, according to the cached board. */
function currentStage(
  queryClient: ReturnType<typeof useQueryClient>,
  customerId: string,
): CustomerStatus | undefined {
  for (const [key, column] of queryClient.getQueriesData<Column>({ queryKey: pipelineKeys.all })) {
    if (column?.pages.some((page) => page.data.some((c) => c.id === customerId))) {
      return key.at(-1) as CustomerStatus;
    }
  }
  return undefined;
}

const COLLAPSED_KEY = 'crm.pipeline.collapsed';

function readCollapsed(): CustomerStatus[] {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(COLLAPSED_KEY) ?? '[]');
    return Array.isArray(value) ? (value as CustomerStatus[]) : [];
  } catch {
    return []; // storage blocked or garbled: everything expanded
  }
}

/** Which columns are collapsed to a narrow strip. Remembered per browser. */
export function useCollapsedColumns() {
  const [collapsed, setCollapsed] = useState(readCollapsed);
  const toggle = useCallback((status: CustomerStatus) => {
    setCollapsed((current) => {
      const next = current.includes(status)
        ? current.filter((s) => s !== status)
        : [...current, status];
      try {
        localStorage.setItem(COLLAPSED_KEY, JSON.stringify(next));
      } catch {
        // Not remembered, but still works for this visit.
      }
      return next;
    });
  }, []);
  return [collapsed, toggle] as const;
}
