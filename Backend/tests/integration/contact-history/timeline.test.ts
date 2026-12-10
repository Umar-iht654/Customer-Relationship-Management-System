/** Chronological ordering, filtering and cursor paging of the timeline and activity feed. */
import type { Express } from 'express';
import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../../src/app.js';
import type { ContactType } from '../../../src/generated/prisma/client.js';
import { createTestContactHistory, createTestCustomer, resetDatabase } from '../../helpers/db.js';
import { createAuthedUser } from '../../helpers/session.js';

let app: Express;
let auth: Record<string, string>;
let userId: string;
let alice: string;
let bob: string;

const day = (n: number) => new Date(Date.UTC(2026, 10, n, 12)); // November n, 2026, 12:00 UTC

beforeEach(async () => {
  await resetDatabase();
  app = createApp();
  const authed = await createAuthedUser();
  auth = authed.auth;
  userId = authed.user.id;
  alice = (await createTestCustomer(userId, { firstName: 'Alice', lastName: 'A' })).id;
  bob = (await createTestCustomer(userId, { firstName: 'Bob', lastName: 'B' })).id;
});

interface Entry {
  id: string;
  summary: string;
  contactDate: string;
  customer: { firstName: string };
}
interface Page {
  status: number;
  body: { data: Entry[]; meta: { limit: number; hasMore: boolean; nextCursor: string | null } };
}

async function get(path: string): Promise<Page> {
  const res = await request(app).get(path).set(auth);
  return { status: res.status, body: res.body as Page['body'] };
}
const feed = (query = '') => get(`/api/v1/contact-history${query}`);
const timeline = (customerId: string, query = '') =>
  get(`/api/v1/customers/${customerId}/contact-history${query}`);
const summaries = (page: Page) => page.body.data.map((e) => e.summary);

/** Records entries out of chronological order, so ordering can't come from insertion order. */
async function seedHistory() {
  const rows: [string, number, ContactType, string][] = [
    [alice, 3, 'EMAIL', 'alice-3'],
    [bob, 5, 'CALL', 'bob-5'],
    [alice, 1, 'CALL', 'alice-1'],
    [alice, 4, 'MEETING', 'alice-4'],
    [bob, 2, 'MESSAGE', 'bob-2'],
  ];
  for (const [customerId, d, type, summary] of rows) {
    await createTestContactHistory(userId, customerId, { contactDate: day(d), type, summary });
  }
}

describe('chronological ordering', () => {
  beforeEach(seedHistory);

  it('lists a customer timeline newest first by when it happened', async () => {
    expect(summaries(await timeline(alice))).toEqual(['alice-4', 'alice-3', 'alice-1']);
  });

  it('lists oldest first with order=asc', async () => {
    expect(summaries(await timeline(alice, '?order=asc'))).toEqual([
      'alice-1',
      'alice-3',
      'alice-4',
    ]);
  });

  it('interleaves customers in the activity feed and names who each was with', async () => {
    const res = await feed();

    expect(summaries(res)).toEqual(['bob-5', 'alice-4', 'alice-3', 'bob-2', 'alice-1']);
    expect(res.body.data[0]?.customer.firstName).toBe('Bob');
  });

  it('orders by contact date, not by when the entry was logged or edited', async () => {
    const late = await createTestContactHistory(userId, alice, {
      contactDate: day(0),
      summary: 'logged late, happened first',
    });
    await request(app).patch(`/api/v1/contact-history/${late.id}`).set(auth).send({ outcome: 'x' });

    expect(summaries(await timeline(alice)).at(-1)).toBe('logged late, happened first');
  });

  it('keeps a stable order for interactions at the same moment', async () => {
    for (let i = 0; i < 5; i += 1) {
      await createTestContactHistory(userId, alice, { contactDate: day(10), summary: `same-${i}` });
    }
    const first = summaries(await timeline(alice));
    expect(summaries(await timeline(alice))).toEqual(first);
    expect(summaries(await timeline(alice, '?order=asc')).slice(-5)).toEqual(
      first.slice(0, 5).reverse(),
    );
  });
});

describe('filtering', () => {
  beforeEach(seedHistory);

  it('filters by one or several types', async () => {
    expect(summaries(await feed('?type=CALL'))).toEqual(['bob-5', 'alice-1']);
    expect(summaries(await feed('?type=CALL,EMAIL'))).toEqual(['bob-5', 'alice-3', 'alice-1']);
    expect(summaries(await feed('?type=CALL&type=EMAIL'))).toEqual(['bob-5', 'alice-3', 'alice-1']);
  });

  it('filters by date range: from inclusive, to exclusive', async () => {
    const from = day(2).toISOString();
    const to = day(4).toISOString();
    expect(summaries(await feed(`?from=${from}&to=${to}`))).toEqual(['alice-3', 'bob-2']);
  });

  it('filters the feed to one customer', async () => {
    expect(summaries(await feed(`?customerId=${bob}`))).toEqual(['bob-5', 'bob-2']);
  });

  it('combines filters', async () => {
    expect(
      summaries(await timeline(alice, `?type=CALL,MEETING&from=${day(2).toISOString()}`)),
    ).toEqual(['alice-4']);
  });

  it.each([
    '?type=FAX',
    '?from=yesterday',
    `?from=${encodeURIComponent('2026-11-05T00:00:00')}`,
    `?from=${day(5).toISOString()}&to=${day(1).toISOString()}`,
    '?order=newest',
    '?customerId=nope',
  ])('rejects %s', async (query) => {
    expect((await feed(query)).status).toBe(400);
  });
});

describe('cursor paging', () => {
  beforeEach(async () => {
    for (let i = 1; i <= 25; i += 1) {
      await createTestContactHistory(userId, i % 2 ? alice : bob, {
        contactDate: day(i),
        summary: `e${String(i).padStart(2, '0')}`,
      });
    }
  });

  async function readAll(query: string) {
    const seen: string[] = [];
    let cursor: string | null = null;
    let pages = 0;
    do {
      const sep = query.includes('?') ? '&' : '?';
      const page = await feed(`${query}${cursor ? `${sep}cursor=${cursor}` : ''}`);
      expect(page.status).toBe(200);
      seen.push(...summaries(page));
      cursor = page.body.meta.nextCursor;
      pages += 1;
    } while (cursor);
    return { seen, pages };
  }

  it('returns 20 by default and says whether there is more', async () => {
    const first = await feed();

    expect(first.body.data).toHaveLength(20);
    expect(first.body.meta).toEqual({ limit: 20, hasMore: true, nextCursor: expect.any(String) });
  });

  it('walks every entry exactly once, newest first', async () => {
    const { seen, pages } = await readAll('?limit=7');

    expect(pages).toBe(4);
    expect(seen).toHaveLength(25);
    expect(seen[0]).toBe('e25');
    expect(seen.at(-1)).toBe('e01');
    expect(new Set(seen).size).toBe(25);
  });

  it('walks every entry exactly once, oldest first', async () => {
    const { seen } = await readAll('?limit=10&order=asc');
    expect(seen).toEqual([...seen].sort());
    expect(seen).toHaveLength(25);
  });

  it('pages correctly through entries that share the same moment', async () => {
    await resetDatabase();
    const authed = await createAuthedUser();
    auth = authed.auth;
    userId = authed.user.id;
    const customer = (await createTestCustomer(userId)).id;
    for (let i = 0; i < 9; i += 1) {
      await createTestContactHistory(userId, customer, {
        contactDate: day(1),
        summary: `tie-${i}`,
      });
    }

    const { seen } = await readAll('?limit=4');
    expect(seen).toHaveLength(9);
    expect(new Set(seen).size).toBe(9);
  });

  it("isn't thrown off by entries added while scrolling", async () => {
    const first = await feed('?limit=10');
    await createTestContactHistory(userId, alice, { contactDate: day(30), summary: 'new arrival' });

    const second = await feed(`?limit=10&cursor=${first.body.meta.nextCursor}`);

    // Page-number paging would repeat e16 here; the cursor continues exactly where it left off.
    expect(summaries(first).at(-1)).toBe('e16');
    expect(summaries(second)[0]).toBe('e15');
  });

  it('works within filters', async () => {
    const { seen } = await readAll(`?limit=3&customerId=${bob}`);
    expect(seen).toEqual([
      'e24',
      'e22',
      'e20',
      'e18',
      'e16',
      'e14',
      'e12',
      'e10',
      'e08',
      'e06',
      'e04',
      'e02',
    ]);
  });

  it('caps the page size at 100', async () => {
    expect((await feed('?limit=100')).status).toBe(200);
    expect((await feed('?limit=101')).status).toBe(400);
    expect((await feed('?limit=0')).status).toBe(400);
  });

  it.each(['not-a-cursor', Buffer.from('{"at":"x","id":"y"}').toString('base64url')])(
    'rejects a malformed cursor (%s)',
    async (cursor) => {
      const res = await feed(`?cursor=${cursor}`);
      expect(res.status).toBe(400);
    },
  );
});

describe('isolation', () => {
  it("never includes another user's interactions", async () => {
    await createTestContactHistory(userId, alice, { summary: 'mine' });
    const other = await createAuthedUser();
    const theirCustomer = await createTestCustomer(other.user.id);
    await createTestContactHistory(other.user.id, theirCustomer.id, { summary: 'theirs' });

    expect(summaries(await feed())).toEqual(['mine']);
    expect(summaries(await feed(`?customerId=${theirCustomer.id}`))).toEqual([]);
    expect((await timeline(theirCustomer.id)).status).toBe(404);
  });

  it('excludes deleted entries', async () => {
    await createTestContactHistory(userId, alice, { summary: 'kept' });
    await createTestContactHistory(userId, alice, { summary: 'gone', deletedAt: new Date() });

    expect(summaries(await timeline(alice))).toEqual(['kept']);
  });
});
