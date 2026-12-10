/**
 * Guards against slow validation (e.g. regex backtracking) on huge inputs. Zod keeps
 * running checks after a length check fails unless told to abort, so a slow pattern can
 * run on the whole value: a phone regex once took ~8.5 s on a 99 KB string, blocking the
 * server for everyone. Every request schema gets near-limit strings in every string field
 * and must reject them quickly.
 */
import { describe, expect, it } from 'vitest';
import type { z } from 'zod';
import { loginBodySchema, registerBodySchema } from '../../src/modules/auth/auth.schemas.js';
import {
  activityFeedQuerySchema,
  createContactHistoryBodySchema,
  updateContactHistoryBodySchema,
} from '../../src/modules/contact-history/contactHistory.schemas.js';
import {
  createCustomerBodySchema,
  listCustomersQuerySchema,
  updateCustomerBodySchema,
} from '../../src/modules/customers/customer.schemas.js';

// Just under the 100 KB JSON body limit; ends in characters that fail most patterns.
const HUGE = {
  digits: '1'.repeat(99_000) + 'x',
  spaced: '1 '.repeat(49_000) + '!',
  emailish: 'a'.repeat(99_000) + '@example.com',
  datetime: '2026-12-10T12:00:00' + '0'.repeat(99_000),
};
const BUDGET_MS = 100;

const cases: [string, z.ZodType, string[]][] = [
  ['register', registerBodySchema, ['name', 'businessName', 'email', 'password', 'timezone']],
  ['login', loginBodySchema, ['email', 'password']],
  [
    'create customer',
    createCustomerBodySchema,
    ['firstName', 'lastName', 'email', 'phone', 'company'],
  ],
  [
    'update customer',
    updateCustomerBodySchema,
    ['firstName', 'lastName', 'email', 'phone', 'company'],
  ],
  ['list customers', listCustomersQuerySchema, ['q', 'email', 'status', 'source', 'sort']],
  [
    'record interaction',
    createContactHistoryBodySchema,
    ['summary', 'outcome', 'contactDate', 'type'],
  ],
  ['update interaction', updateContactHistoryBodySchema, ['summary', 'outcome', 'contactDate']],
  ['activity feed', activityFeedQuerySchema, ['from', 'to', 'cursor', 'customerId', 'type']],
];

describe('validation of oversized input', () => {
  for (const [name, schema, fields] of cases) {
    for (const field of fields) {
      for (const [shape, value] of Object.entries(HUGE)) {
        it(`${name}: rejects a ${value.length}-char ${shape} ${field} quickly`, () => {
          const started = performance.now();
          const result = schema.safeParse({ [field]: value });
          const elapsed = performance.now() - started;

          expect(result.success).toBe(false);
          expect(elapsed).toBeLessThan(BUDGET_MS);
        });
      }
    }
  }
});
