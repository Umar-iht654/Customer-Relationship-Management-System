import type { Express } from 'express';
import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../../../src/app.js';
import { resetDatabase } from '../../helpers/db.js';
import { createAuthedUser } from '../../helpers/session.js';
import { customer, freezeTime, getJson } from './helpers.js';

let app: Express;
let auth: Record<string, string>;
let userId: string;

async function login(timezone = 'UTC') {
  const authed = await createAuthedUser({ timezone });
  auth = authed.auth;
  userId = authed.user.id;
}

beforeEach(async () => {
  await resetDatabase();
  freezeTime();
  app = createApp();
  await login();
});

afterEach(() => {
  vi.useRealTimers();
});

const stats = (query = '') => getJson(app, `/api/v1/dashboard/customers${query}`, auth);

describe('authentication', () => {
  it.each(['/customers', '/contact-history', '/activity'])(
    'GET /dashboard%s requires a logged-in user',
    async (path) => {
      expect((await request(app).get(`/api/v1/dashboard${path}`)).status).toBe(401);
    },
  );
});

describe('GET /dashboard/customers', () => {
  it('returns zeros (not errors) for a new account', async () => {
    const { status, body } = await stats();

    expect(status).toBe(200);
    expect(body.data.totals).toEqual({
      customers: 0,
      openPipeline: 0,
      won: 0,
      lost: 0,
      winRate: null,
    });
    expect(body.data.newCustomers).toEqual({ current: 0, previous: 0, change: null });
    expect(body.data.byStatus).toHaveLength(6);
    expect(body.data.bySource).toHaveLength(7);
    expect(
      body.data.byStatus.every(
        (s: { count: number; share: number }) => s.count === 0 && s.share === 0,
      ),
    ).toBe(true);
    expect(body.data.newCustomersOverTime).toHaveLength(30);
  });

  it('counts customers by status and source, with totals and win rate', async () => {
    const rows = [
      { status: 'NEW_LEAD', source: 'WEBSITE' },
      { status: 'NEW_LEAD', source: 'REFERRAL' },
      { status: 'INTERESTED', source: 'REFERRAL' },
      { status: 'WON', source: 'REFERRAL' },
      { status: 'WON', source: 'WEBSITE' },
      { status: 'LOST', source: 'INSTAGRAM' },
    ] as const;
    for (const row of rows) await customer(userId, row);

    const { body } = await stats();

    expect(body.data.totals).toEqual({
      customers: 6,
      openPipeline: 3,
      won: 2,
      lost: 1,
      winRate: 0.667,
    });
    expect(body.data.byStatus).toEqual([
      { status: 'NEW_LEAD', count: 2, share: 0.333 },
      { status: 'CONTACTED', count: 0, share: 0 },
      { status: 'INTERESTED', count: 1, share: 0.167 },
      { status: 'PROPOSAL_SENT', count: 0, share: 0 },
      { status: 'WON', count: 2, share: 0.333 },
      { status: 'LOST', count: 1, share: 0.167 },
    ]);
    // Biggest source first, then the rest in their usual order.
    expect(body.data.bySource.slice(0, 3)).toEqual([
      { source: 'REFERRAL', count: 3, share: 0.5 },
      { source: 'WEBSITE', count: 2, share: 0.333 },
      { source: 'INSTAGRAM', count: 1, share: 0.167 },
    ]);
    expect(body.data.bySource.slice(3).map((s: { source: string }) => s.source)).toEqual([
      'EMAIL',
      'PHONE',
      'WALK_IN',
      'OTHER',
    ]);
  });

  it("excludes customers in the trash and other users' customers", async () => {
    await customer(userId, { status: 'WON' });
    await customer(userId, { status: 'WON', deletedAt: new Date(), createdAt: new Date() });
    const other = await createAuthedUser();
    await customer(other.user.id, { status: 'LOST', createdAt: new Date() });

    const { body } = await stats('?period=7d');

    expect(body.data.totals).toMatchObject({ customers: 1, won: 1, lost: 0, winRate: 1 });
    expect(body.data.newCustomers.current).toBe(0);
    const sourceTotal = body.data.bySource.reduce(
      (n: number, s: { count: number }) => n + s.count,
      0,
    );
    expect(sourceTotal).toBe(1);
  });

  it('compares new customers this period with the previous one', async () => {
    // 7d (UTC): this period = 4-10 Dec, previous = 27 Nov-3 Dec.
    await customer(userId, { createdAt: new Date('2026-12-10T08:00:00Z') });
    await customer(userId, { createdAt: new Date('2026-12-09T08:00:00Z') });
    await customer(userId, { createdAt: new Date('2026-12-04T00:00:00Z') }); // first instant of the period
    await customer(userId, { createdAt: new Date('2026-12-03T23:59:59Z') }); // last instant of the previous
    await customer(userId, { createdAt: new Date('2026-11-27T00:00:00Z') });
    await customer(userId, { createdAt: new Date('2026-11-26T23:59:59Z') }); // before both

    const { body } = await stats('?period=7d');

    expect(body.data.newCustomers).toEqual({ current: 3, previous: 2, change: 0.5 });
    expect(body.data.period).toEqual({
      key: '7d',
      granularity: 'day',
      timezone: 'UTC',
      from: '2026-12-04T00:00:00.000Z',
      to: '2026-12-10T12:00:00.000Z',
      previousFrom: '2026-11-27T00:00:00.000Z',
    });
    expect(body.data.newCustomersOverTime).toEqual([
      { bucket: '2026-12-04', count: 1 },
      { bucket: '2026-12-05', count: 0 },
      { bucket: '2026-12-06', count: 0 },
      { bucket: '2026-12-07', count: 0 },
      { bucket: '2026-12-08', count: 0 },
      { bucket: '2026-12-09', count: 1 },
      { bucket: '2026-12-10', count: 1 },
    ]);
  });

  it("uses the user's time zone for period boundaries and buckets", async () => {
    // Auckland is UTC+13 in December: "now" is 01:00 on 11 Dec there.
    await resetDatabase();
    await login('Pacific/Auckland');
    await customer(userId, { createdAt: new Date('2026-12-04T10:30:00Z') }); // 23:30 on 4 Dec local
    await customer(userId, { createdAt: new Date('2026-12-04T11:30:00Z') }); // 00:30 on 5 Dec local
    await customer(userId, { createdAt: new Date('2026-12-10T11:30:00Z') }); // 00:30 on 11 Dec local

    const { body } = await stats('?period=7d');

    expect(body.data.period.from).toBe('2026-12-04T11:00:00.000Z'); // midnight 5 Dec in Auckland
    expect(body.data.newCustomers).toMatchObject({ current: 2, previous: 1 });
    const series = body.data.newCustomersOverTime as { bucket: string; count: number }[];
    expect(series[0]).toEqual({ bucket: '2026-12-05', count: 1 });
    expect(series.at(-1)).toEqual({ bucket: '2026-12-11', count: 1 });
  });

  it('buckets 12w by week, starting on Mondays, across a DST change', async () => {
    await resetDatabase();
    await login('Europe/London'); // clocks went back on 25 Oct 2026
    await customer(userId, { createdAt: new Date('2026-10-26T09:00:00Z') });

    const { body } = await stats('?period=12w');
    const series = body.data.newCustomersOverTime as { bucket: string; count: number }[];

    expect(body.data.period.granularity).toBe('week');
    expect(series).toHaveLength(12);
    expect(series[0]?.bucket).toBe('2026-09-21');
    expect(series.at(-1)?.bucket).toBe('2026-12-07');
    expect(series.every((p) => new Date(`${p.bucket}T12:00:00Z`).getUTCDay() === 1)).toBe(true);
    expect(series.find((p) => p.bucket === '2026-10-26')?.count).toBe(1);
  });

  it('buckets 12m by month', async () => {
    await customer(userId, { createdAt: new Date('2026-02-28T12:00:00Z') });

    const { body } = await stats('?period=12m');
    const series = body.data.newCustomersOverTime as { bucket: string; count: number }[];

    expect(series.map((p) => p.bucket)).toEqual(
      Array.from({ length: 12 }, (_, i) => `2026-${String(i + 1).padStart(2, '0')}-01`),
    );
    expect(series[1]).toEqual({ bucket: '2026-02-01', count: 1 });
    expect(body.data.period.previousFrom).toBe('2025-01-01T00:00:00.000Z');
  });

  it('rejects an unknown period', async () => {
    expect((await stats('?period=1y')).status).toBe(400);
  });
});
