/** Typed sample API data. The types come from the OpenAPI document, so fixtures can't drift. */
import type {
  AuthResult,
  ContactStats,
  Customer,
  Note,
  CustomerStats,
  DashboardPeriodKey,
  PaginationMeta,
  Session,
  User,
} from '../api/types.ts';

export const testUser: User = {
  id: '6f1d1b9e-4c1a-4f7e-9a51-2b3c4d5e6f70',
  name: 'Ada Lovelace',
  businessName: 'Analytical Engines Ltd',
  email: 'ada@example.com',
  timezone: 'Europe/London',
  createdAt: '2026-01-01T09:00:00.000Z',
};

export function authResult(accessToken = 'access-token-1'): AuthResult {
  return {
    user: testUser,
    accessToken,
    accessTokenExpiresAt: '2026-01-01T09:15:00.000Z',
  };
}

let customerCount = 0;

export function customer(overrides: Partial<Customer> = {}): Customer {
  customerCount += 1;
  return {
    id: `00000000-0000-4000-8000-${String(customerCount).padStart(12, '0')}`,
    firstName: 'Grace',
    lastName: 'Hopper',
    email: 'grace@example.com',
    phone: null,
    company: 'Navy Labs',
    status: 'NEW_LEAD',
    source: 'REFERRAL',
    createdAt: '2026-01-02T09:00:00.000Z',
    updatedAt: '2026-01-02T09:00:00.000Z',
    deletedAt: null,
    ...overrides,
  };
}

export function customerPage(customers: Customer[], meta: Partial<PaginationMeta> = {}) {
  const pageSize = meta.pageSize ?? 20;
  const total = meta.total ?? customers.length;
  return {
    data: customers,
    meta: {
      page: 1,
      pageSize,
      total,
      totalPages: Math.max(1, Math.ceil(total / pageSize)),
      ...meta,
    },
  };
}

function period(key: DashboardPeriodKey = '30d'): CustomerStats['period'] {
  return {
    key,
    granularity: key === '12m' ? 'month' : key === '12w' ? 'week' : 'day',
    timezone: testUser.timezone,
    from: '2026-01-01T00:00:00.000Z',
    to: '2026-01-31T00:00:00.000Z',
    previousFrom: '2025-12-02T00:00:00.000Z',
  };
}

/** Dashboard customer statistics; an empty account unless overridden. */
export function customerStats(overrides: Partial<CustomerStats> = {}): CustomerStats {
  return {
    period: period(overrides.period?.key),
    totals: { customers: 0, openPipeline: 0, won: 0, lost: 0, winRate: null },
    newCustomers: { current: 0, previous: 0, change: null },
    newCustomersOverTime: [],
    byStatus: [],
    bySource: [],
    ...overrides,
  };
}

/** Dashboard contact statistics; an empty account unless overridden. */
export function contactStats(overrides: Partial<ContactStats> = {}): ContactStats {
  return {
    period: period(overrides.period?.key),
    interactions: { current: 0, previous: 0, change: null },
    customersContacted: 0,
    averagePerContactedCustomer: null,
    byType: [],
    overTime: [],
    mostContacted: [],
    needsFollowUp: { staleAfterDays: 30, count: 0, customers: [] },
    ...overrides,
  };
}

export function session(overrides: Partial<Session> = {}): Session {
  return {
    id: '11111111-1111-4111-8111-111111111111',
    createdAt: '2026-01-01T09:00:00.000Z',
    lastUsedAt: '2026-01-05T09:00:00.000Z',
    expiresAt: '2026-01-31T09:00:00.000Z',
    userAgent:
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36',
    ipAddress: '203.0.113.7',
    current: true,
    ...overrides,
  };
}

let noteCount = 0;

/** A note, unedited unless `editedAt` is given. */
export function note(overrides: Partial<Note> = {}): Note {
  noteCount += 1;
  return {
    id: `00000000-0000-4000-a000-${String(noteCount).padStart(12, '0')}`,
    customerId: '00000000-0000-4000-8000-000000000001',
    content: 'A note',
    createdAt: '2026-01-05T09:00:00.000Z',
    updatedAt: '2026-01-05T09:00:00.000Z',
    editedAt: null,
    ...overrides,
  };
}
