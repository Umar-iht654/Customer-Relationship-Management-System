import { api, unwrap } from '../../api/client.ts';
import type {
  CreateCustomerRequest,
  Customer,
  CustomerListParams,
  DuplicateEmailWarning,
  UpdateCustomerRequest,
} from '../../api/types.ts';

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
  /** Active customers with exactly this (normalised) email. */
  byEmail: (email: string) => [...customerKeys.all, 'by-email', email] as const,
};

/** A saved customer, plus any warnings (e.g. another customer already uses the email). */
export interface CustomerMutationResult {
  customer: Customer;
  warnings: DuplicateEmailWarning[];
}

export function fetchCustomers(params: CustomerListParams, signal?: AbortSignal) {
  return unwrap(api.GET('/customers', { params: { query: params }, signal }));
}

/** One active customer (404 if it's in the trash or doesn't exist). */
export async function fetchCustomer(id: string, signal?: AbortSignal): Promise<Customer> {
  const { data } = await unwrap(api.GET('/customers/{id}', { params: { path: { id } }, signal }));
  return data;
}

/** Active customers using `email` (exact match; the API normalises case). */
export async function fetchCustomersByEmail(email: string, signal?: AbortSignal) {
  const { data } = await unwrap(
    api.GET('/customers', { params: { query: { email, pageSize: 5 } }, signal }),
  );
  return data;
}

export async function createCustomer(body: CreateCustomerRequest): Promise<CustomerMutationResult> {
  const { data, warnings } = await unwrap(api.POST('/customers', { body }));
  return { customer: data, warnings };
}

export async function updateCustomer(
  id: string,
  body: UpdateCustomerRequest,
): Promise<CustomerMutationResult> {
  const { data, warnings } = await unwrap(
    api.PATCH('/customers/{id}', { params: { path: { id } }, body }),
  );
  return { customer: data, warnings };
}

/** Moves a customer to the trash (soft delete: restorable, history kept). */
export async function deleteCustomer(id: string): Promise<void> {
  await unwrap(api.DELETE('/customers/{id}', { params: { path: { id } } }));
}

export async function restoreCustomer(id: string): Promise<CustomerMutationResult> {
  const { data, warnings } = await unwrap(
    api.POST('/customers/{id}/restore', { params: { path: { id } } }),
  );
  return { customer: data, warnings };
}
