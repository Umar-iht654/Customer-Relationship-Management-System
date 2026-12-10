/** Typed sample API data. The types come from the OpenAPI document, so fixtures can't drift. */
import type { AuthResult, Customer, User } from '../api/types.ts';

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
