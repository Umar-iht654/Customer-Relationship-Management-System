import type { Express } from 'express';
import request from 'supertest';
import { vi } from 'vitest';
import type { Prisma } from '../../../src/generated/prisma/client.js';
import { createTestContactHistory, createTestCustomer } from '../../helpers/db.js';

/** Thursday 10 December 2026, 12:00 UTC: "now" for every dashboard test. */
export const NOW = new Date('2026-12-10T12:00:00Z');
const DAY_MS = 24 * 60 * 60 * 1000;

export const daysAgo = (days: number) => new Date(NOW.getTime() - days * DAY_MS);

/** Freezes Date only, so timers and database I/O keep working. */
export function freezeTime() {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(NOW);
}

/** A customer created 400 days ago unless stated, so it never lands in a period by accident. */
export function customer(
  userId: string,
  overrides: Partial<Prisma.CustomerUncheckedCreateInput> = {},
) {
  return createTestCustomer(userId, { createdAt: daysAgo(400), ...overrides });
}

export function interaction(
  userId: string,
  customerId: string,
  contactDate: Date,
  overrides: Partial<Prisma.ContactHistoryUncheckedCreateInput> = {},
) {
  return createTestContactHistory(userId, customerId, { contactDate, ...overrides });
}

export async function getJson(app: Express, path: string, auth: Record<string, string>) {
  const res = await request(app).get(path).set(auth);
  // Raw JSON from the API; each assertion reads the field it checks.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return { status: res.status, body: res.body as { data: any; error?: { code: string } } };
}
