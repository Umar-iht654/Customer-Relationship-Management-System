import type { Express } from 'express';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../../../src/app.js';
import { resetDatabase } from '../../helpers/db.js';
import { createAuthedUser } from '../../helpers/session.js';
import { customer, daysAgo, freezeTime, getJson, interaction } from './helpers.js';

let app: Express;
let auth: Record<string, string>;
let userId: string;

beforeEach(async () => {
  await resetDatabase();
  freezeTime();
  app = createApp();
  const authed = await createAuthedUser();
  auth = authed.auth;
  userId = authed.user.id;
});

afterEach(() => {
  vi.useRealTimers();
});

const stats = (query = '') => getJson(app, `/api/v1/dashboard/contact-history${query}`, auth);

describe('interaction totals and breakdowns', () => {
  it('returns zeros for an account with no interactions', async () => {
    const { status, body } = await stats();

    expect(status).toBe(200);
    expect(body.data).toMatchObject({
      interactions: { current: 0, previous: 0, change: null },
      customersContacted: 0,
      averagePerContactedCustomer: null,
      mostContacted: [],
      needsFollowUp: { staleAfterDays: 30, count: 0, customers: [] },
    });
    expect(body.data.byType).toHaveLength(5);
    expect(body.data.overTime).toHaveLength(30);
  });

  it('compares this period with the previous one and counts distinct customers', async () => {
    // 7d (UTC): this period = 4-10 Dec, previous = 27 Nov-3 Dec.
    const a = await customer(userId);
    const b = await customer(userId);
    await interaction(userId, a.id, new Date('2026-12-10T09:00:00Z'), { type: 'CALL' });
    await interaction(userId, a.id, new Date('2026-12-04T00:00:00Z'), { type: 'EMAIL' });
    await interaction(userId, b.id, new Date('2026-12-06T15:00:00Z'), { type: 'CALL' });
    await interaction(userId, b.id, new Date('2026-12-01T10:00:00Z'), { type: 'MEETING' }); // previous
    await interaction(userId, b.id, new Date('2026-11-20T10:00:00Z'), { type: 'MEETING' }); // neither

    const { body } = await stats('?period=7d');

    expect(body.data.interactions).toEqual({ current: 3, previous: 1, change: 2 });
    expect(body.data.customersContacted).toBe(2);
    expect(body.data.averagePerContactedCustomer).toBe(1.5);
    expect(body.data.byType).toEqual([
      { type: 'CALL', count: 2, share: 0.667 },
      { type: 'EMAIL', count: 1, share: 0.333 },
      { type: 'MEETING', count: 0, share: 0 },
      { type: 'MESSAGE', count: 0, share: 0 },
      { type: 'OTHER', count: 0, share: 0 },
    ]);
    expect(body.data.overTime).toEqual([
      { bucket: '2026-12-04', count: 1 },
      { bucket: '2026-12-05', count: 0 },
      { bucket: '2026-12-06', count: 1 },
      { bucket: '2026-12-07', count: 0 },
      { bucket: '2026-12-08', count: 0 },
      { bucket: '2026-12-09', count: 0 },
      { bucket: '2026-12-10', count: 1 },
    ]);
  });

  it('ignores interactions dated after now (clock-drift allowance) everywhere', async () => {
    const c = await customer(userId);
    await interaction(userId, c.id, daysAgo(1));
    await interaction(userId, c.id, new Date(Date.now() + 3 * 60 * 1000)); // 3 minutes ahead

    const { body } = await stats('?period=7d');
    const charted = body.data.overTime.reduce((n: number, p: { count: number }) => n + p.count, 0);
    const byType = body.data.byType.reduce((n: number, t: { count: number }) => n + t.count, 0);

    expect(body.data.interactions.current).toBe(1);
    expect(charted).toBe(1);
    expect(byType).toBe(1);
    expect(body.data.mostContacted[0].interactions).toBe(1);
  });

  it("excludes deleted interactions, customers in the trash and other users' data", async () => {
    const active = await customer(userId);
    const binned = await customer(userId, { deletedAt: new Date() });
    await interaction(userId, active.id, daysAgo(1));
    await interaction(userId, active.id, daysAgo(1), { deletedAt: new Date() });
    await interaction(userId, binned.id, daysAgo(1));
    const other = await createAuthedUser();
    const theirs = await customer(other.user.id);
    await interaction(other.user.id, theirs.id, daysAgo(1));

    const { body } = await stats();

    expect(body.data.interactions.current).toBe(1);
    expect(body.data.customersContacted).toBe(1);
    expect(body.data.mostContacted).toHaveLength(1);
    expect(body.data.mostContacted[0].customer.id).toBe(active.id);
    expect(body.data.overTime.reduce((n: number, p: { count: number }) => n + p.count, 0)).toBe(1);
  });
});

describe('most contacted', () => {
  it('ranks customers by interactions this period, then by most recent contact', async () => {
    const names = ['Ann', 'Ben', 'Cat', 'Dan', 'Eve', 'Fay'];
    const ids: Record<string, string> = {};
    for (const name of names) ids[name] = (await customer(userId, { firstName: name })).id;

    const counts: Record<string, number> = { Ann: 1, Ben: 4, Cat: 2, Dan: 2, Eve: 3, Fay: 1 };
    for (const [name, n] of Object.entries(counts)) {
      for (let i = 0; i < n; i += 1) {
        // Ties are broken by most recent contact: Dan beats Cat, and Fay beats Ann.
        const when = name === 'Dan' ? daysAgo(1 + i) : name === 'Fay' ? daysAgo(3) : daysAgo(5 + i);
        await interaction(userId, ids[name] ?? '', when);
      }
    }
    await interaction(userId, ids.Ann ?? '', daysAgo(60)); // outside the 30d period: not counted

    const { body } = await stats();
    const ranked = body.data.mostContacted as {
      customer: { firstName: string };
      interactions: number;
      lastContactDate: string;
    }[];

    expect(ranked.map((r) => [r.customer.firstName, r.interactions])).toEqual([
      ['Ben', 4],
      ['Eve', 3],
      ['Dan', 2],
      ['Cat', 2],
      ['Fay', 1],
    ]);
    expect(ranked[2]?.lastContactDate).toBe(daysAgo(1).toISOString());
  });
});

describe('needs follow-up', () => {
  async function seedFollowUps() {
    const make = async (firstName: string, extra: object, lastContactDaysAgo: number | null) => {
      const c = await customer(userId, { firstName, ...extra });
      if (lastContactDaysAgo !== null) await interaction(userId, c.id, daysAgo(lastContactDaysAgo));
      return c;
    };
    await make('Stale', { status: 'CONTACTED' }, 40);
    await make('Fresh', { status: 'INTERESTED' }, 10);
    await make('NeverOld', { status: 'NEW_LEAD', createdAt: daysAgo(50) }, null);
    await make('NeverNew', { status: 'NEW_LEAD', createdAt: daysAgo(5) }, null);
    await make('Won', { status: 'WON' }, 100);
    await make('Lost', { status: 'LOST' }, 100);
    await make('Binned', { status: 'CONTACTED', deletedAt: new Date() }, 100);
    // Only a deleted interaction is recent: the last *visible* contact was 60 days ago.
    const hidden = await make('DeletedRecent', { status: 'PROPOSAL_SENT' }, 60);
    await interaction(userId, hidden.id, daysAgo(2), { deletedAt: new Date() });
  }

  it('lists open-pipeline customers without contact for 30 days, longest first', async () => {
    await seedFollowUps();

    const { body } = await stats();

    expect(body.data.needsFollowUp.count).toBe(3);
    expect(
      body.data.needsFollowUp.customers.map(
        (c: {
          customer: { firstName: string };
          lastContactDate: string | null;
          daysSinceContact: number;
        }) => [
          c.customer.firstName,
          c.lastContactDate === null ? null : 'date',
          c.daysSinceContact,
        ],
      ),
    ).toEqual([
      ['DeletedRecent', 'date', 60],
      ['NeverOld', null, 50],
      ['Stale', 'date', 40],
    ]);
  });

  it('honours a custom threshold', async () => {
    await seedFollowUps();

    const { body } = await stats('?staleAfterDays=45');

    expect(body.data.needsFollowUp.staleAfterDays).toBe(45);
    expect(
      body.data.needsFollowUp.customers.map(
        (c: { customer: { firstName: string } }) => c.customer.firstName,
      ),
    ).toEqual(['DeletedRecent', 'NeverOld']);
  });

  it('lists at most 5 but counts them all', async () => {
    for (let i = 0; i < 7; i += 1) await customer(userId, { createdAt: daysAgo(100 + i) });

    const { body } = await stats();

    expect(body.data.needsFollowUp.count).toBe(7);
    expect(body.data.needsFollowUp.customers).toHaveLength(5);
  });

  it("never includes another user's customers", async () => {
    const other = await createAuthedUser();
    await customer(other.user.id, { createdAt: daysAgo(100) });

    expect((await stats()).body.data.needsFollowUp.count).toBe(0);
  });

  it.each(['?staleAfterDays=0', '?staleAfterDays=366', '?period=forever'])(
    'rejects %s',
    async (q) => {
      expect((await stats(q)).status).toBe(400);
    },
  );
});
