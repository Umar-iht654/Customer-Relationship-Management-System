import { AppError } from '../../errors/AppError.js';
import type { Warning } from '../../http/respond.js';
import { type CustomerRecord, customerRepository } from './customer.repository.js';
import type {
  CreateCustomerInput,
  ListCustomersQuery,
  UpdateCustomerInput,
} from './customer.schemas.js';

export interface CustomerResult {
  customer: CustomerRecord;
  warnings: Warning[];
}

const notFound = () => AppError.notFound('Customer');

/**
 * Duplicate emails are allowed (two contacts can share a company inbox), but the
 * user should know, so the response carries a warning listing the other customers.
 */
async function duplicateEmailWarnings(
  userId: string,
  email: string | null | undefined,
  excludeId?: string,
): Promise<Warning[]> {
  if (!email) return [];
  const matches = await customerRepository.findActiveByEmail(userId, email, excludeId);
  if (matches.length === 0) return [];

  const names = matches.map((c) => `${c.firstName} ${c.lastName}`).join(', ');
  return [
    {
      code: 'DUPLICATE_EMAIL',
      message: `${email} is already used by ${matches.length === 1 ? 'another customer' : `${matches.length} other customers`}: ${names}`,
      details: { email, customers: matches },
    },
  ];
}

export const customerService = {
  async list(userId: string, query: ListCustomersQuery) {
    const order = query.order ?? (query.sort.endsWith('At') ? 'desc' : 'asc');
    const { items, total } = await customerRepository.list(
      userId,
      {
        search: query.q,
        statuses: query.status,
        sources: query.source,
        email: query.email,
        deleted: query.deleted,
      },
      {
        sort: query.sort,
        order,
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
      },
    );
    return {
      items,
      meta: {
        page: query.page,
        pageSize: query.pageSize,
        total,
        totalPages: Math.ceil(total / query.pageSize),
      },
    };
  },

  async get(userId: string, id: string): Promise<CustomerRecord> {
    const customer = await customerRepository.findActive(userId, id);
    if (!customer) throw notFound();
    return customer;
  },

  async create(userId: string, input: CreateCustomerInput): Promise<CustomerResult> {
    const warnings = await duplicateEmailWarnings(userId, input.email);
    const customer = await customerRepository.create(userId, {
      firstName: input.firstName,
      lastName: input.lastName,
      email: input.email ?? null,
      phone: input.phone ?? null,
      company: input.company ?? null,
      status: input.status,
      source: input.source,
    });
    return { customer, warnings };
  },

  async update(userId: string, id: string, input: UpdateCustomerInput): Promise<CustomerResult> {
    const customer = await customerRepository.update(userId, id, input);
    if (!customer) throw notFound();
    // Only warn when the email is being set; an unrelated edit shouldn't nag.
    const warnings =
      input.email === undefined ? [] : await duplicateEmailWarnings(userId, customer.email, id);
    return { customer, warnings };
  },

  async remove(userId: string, id: string): Promise<void> {
    if (!(await customerRepository.softDelete(userId, id, new Date()))) throw notFound();
  },

  async restore(userId: string, id: string): Promise<CustomerResult> {
    const customer = await customerRepository.restore(userId, id);
    if (!customer) throw notFound();
    return { customer, warnings: await duplicateEmailWarnings(userId, customer.email, id) };
  },
};
