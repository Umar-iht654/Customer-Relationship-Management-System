import type { Express } from 'express';
import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../../src/app.js';
import type { Prisma } from '../../../src/generated/prisma/client.js';
import { createTestCustomer, prisma, resetDatabase } from '../../helpers/db.js';
import { createAuthedUser } from '../../helpers/session.js';

let app: Express;
let auth: Record<string, string>;
let userId: string;

beforeEach(async () => {
  await resetDatabase();
  app = createApp();
  const authed = await createAuthedUser();
  auth = authed.auth;
  userId = authed.user.id;
});

type Customer = { id: string; firstName: string; lastName: string; company: string | null };

interface ListResponse {
  status: number;
  body: { data: Customer[]; meta: Record<string, number> };
}

async function list(query = ''): Promise<ListResponse> {
  const res = await request(app).get(`/api/v1/customers${query}`).set(auth);
  return { status: res.status, body: res.body as ListResponse['body'] };
}

const names = (res: { body: { data: Customer[] } }) =>
  res.body.data.map((c) => `${c.firstName} ${c.lastName}`);

/** Creates customers in order, so later ones are newer. */
async function seed(rows: Omit<Prisma.CustomerUncheckedCreateInput, 'userId'>[]) {
  const created = [];
  for (const row of rows) created.push(await createTestCustomer(userId, row));
  return created;
}

describe('scope', () => {
  it("only returns the user's own active customers", async () => {
    await seed([
      { firstName: 'Mine', lastName: 'One' },
      { firstName: 'Mine', lastName: 'Two' },
    ]);
    await createTestCustomer(userId, {
      firstName: 'Deleted',
      lastName: 'One',
      deletedAt: new Date(),
    });
    const other = await createAuthedUser();
    await createTestCustomer(other.user.id, { firstName: 'Theirs', lastName: 'One' });

    const res = await list();

    expect(res.status).toBe(200);
    expect(names(res).sort()).toEqual(['Mine One', 'Mine Two']);
    expect(res.body.meta.total).toBe(2);
  });

  it("never finds another user's customers by search or exact email", async () => {
    // The frontend's live duplicate-email check uses ?email=, so a leak here would show
    // one account the names of another account's customers.
    await seed([{ firstName: 'Mine', lastName: 'Only', email: 'mine@acme.com' }]);
    const other = await createAuthedUser();
    await createTestCustomer(other.user.id, {
      firstName: 'Secret',
      lastName: 'Contact',
      email: 'shared@acme.com',
      company: 'Rival Ltd',
    });

    for (const query of ['?email=shared@acme.com', '?q=secret', '?q=rival', '?q=shared@acme']) {
      const res = await list(query);
      expect(res.status, query).toBe(200);
      expect(names(res), query).toEqual([]);
    }
    expect(names(await list('?deleted=true&q=secret'))).toEqual([]);
  });

  it('lists the trash with deleted=true', async () => {
    await seed([{ firstName: 'Active', lastName: 'One' }]);
    await createTestCustomer(userId, {
      firstName: 'Binned',
      lastName: 'One',
      deletedAt: new Date(),
    });
    const other = await createAuthedUser();
    await createTestCustomer(other.user.id, {
      firstName: 'Theirs',
      lastName: 'Binned',
      deletedAt: new Date(),
    });

    const res = await list('?deleted=true');

    expect(names(res)).toEqual(['Binned One']);
  });
});

describe('pagination', () => {
  beforeEach(async () => {
    await seed(
      Array.from({ length: 25 }, (_, i) => ({
        firstName: 'C',
        lastName: String(i).padStart(2, '0'),
      })),
    );
  });

  it('returns 20 per page by default, newest first, with paging metadata', async () => {
    const res = await list();

    expect(res.body.data).toHaveLength(20);
    expect(res.body.data[0]?.lastName).toBe('24');
    expect(res.body.meta).toEqual({ page: 1, pageSize: 20, total: 25, totalPages: 2 });
  });

  it('pages without gaps or overlaps', async () => {
    const pages = await Promise.all([1, 2, 3].map((page) => list(`?pageSize=10&page=${page}`)));
    const ids = pages.flatMap((p) => p.body.data.map((c) => c.id));

    expect(ids).toHaveLength(25);
    expect(new Set(ids).size).toBe(25);
  });

  it('returns an empty page past the end', async () => {
    const res = await list('?page=5');
    expect(res.body.data).toEqual([]);
    expect(res.body.meta.total).toBe(25);
  });

  it.each(['?pageSize=101', '?pageSize=0', '?page=0', '?page=abc'])('rejects %s', async (query) => {
    const res = await list(query);
    expect(res.status).toBe(400);
  });
});

describe('search (q)', () => {
  beforeEach(async () => {
    await seed([
      {
        firstName: 'Jane',
        lastName: 'Doe',
        company: 'Doe Plumbing',
        email: 'jane@doeplumbing.co.uk',
      },
      { firstName: 'John', lastName: 'Doe', company: 'Acme', phone: '+44 7700 900123' },
      { firstName: 'Janet', lastName: 'Smith', company: 'Globex', email: 'janet@globex.com' },
      { firstName: 'Olu', lastName: 'Adeyemi', company: '100% Organic' },
      { firstName: 'Sam', lastName: 'Lee', company: 'snake_case ltd' },
    ]);
  });

  it.each([
    ['first name, partial, any case', 'JAN', ['Jane Doe', 'Janet Smith']],
    ['last name', 'doe', ['Jane Doe', 'John Doe']],
    ['company', 'globex', ['Janet Smith']],
    ['email', 'doeplumbing', ['Jane Doe']],
    ['phone', '900123', ['John Doe']],
    ['several words: all must match', 'jane doe', ['Jane Doe']],
    ['words across fields', 'john acme', ['John Doe']],
    ['no match', 'zebra', []],
  ])('matches by %s', async (_name, q, expected) => {
    const res = await list(`?q=${encodeURIComponent(q)}`);
    expect(names(res).sort()).toEqual([...expected].sort());
  });

  it('treats % and _ literally rather than as wildcards', async () => {
    expect(names(await list(`?q=${encodeURIComponent('%')}`))).toEqual(['Olu Adeyemi']);
    expect(names(await list('?q=_'))).toEqual(['Sam Lee']);
    expect(names(await list('?q=e_c'))).toEqual(['Sam Lee']);
  });

  it('ignores an empty or blank search', async () => {
    expect((await list('?q=')).body.meta.total).toBe(5);
    expect((await list('?q=%20%20')).body.meta.total).toBe(5);
  });

  it('rejects a search over 100 characters', async () => {
    expect((await list(`?q=${'a'.repeat(101)}`)).status).toBe(400);
  });
});

describe('filters', () => {
  beforeEach(async () => {
    await seed([
      { firstName: 'New', lastName: 'Lead', status: 'NEW_LEAD', source: 'WEBSITE' },
      { firstName: 'Hot', lastName: 'Prospect', status: 'INTERESTED', source: 'REFERRAL' },
      {
        firstName: 'Big',
        lastName: 'Win',
        status: 'WON',
        source: 'REFERRAL',
        email: 'win@acme.com',
      },
      { firstName: 'Lost', lastName: 'Cause', status: 'LOST', source: 'WEBSITE' },
    ]);
  });

  it('filters by one status', async () => {
    expect(names(await list('?status=WON'))).toEqual(['Big Win']);
  });

  it('filters by several statuses (repeated or comma-separated)', async () => {
    const repeated = await list('?status=WON&status=LOST');
    const commas = await list('?status=WON,LOST');
    expect(names(repeated).sort()).toEqual(['Big Win', 'Lost Cause']);
    expect(names(commas).sort()).toEqual(['Big Win', 'Lost Cause']);
  });

  it('filters by source, and combines filters', async () => {
    expect(names(await list('?source=REFERRAL')).sort()).toEqual(['Big Win', 'Hot Prospect']);
    expect(names(await list('?source=WEBSITE&status=LOST'))).toEqual(['Lost Cause']);
  });

  it('filters by exact email, ignoring case (for duplicate checks)', async () => {
    expect(names(await list('?email=WIN@acme.com'))).toEqual(['Big Win']);
    expect(names(await list('?email=win@acme.co'))).toEqual([]);
  });

  it('combines filters with search', async () => {
    expect(names(await list('?status=NEW_LEAD,LOST&q=lost'))).toEqual(['Lost Cause']);
  });

  it.each(['?status=MAYBE', '?source=TELEPATHY', '?email=nope', '?deleted=perhaps'])(
    'rejects %s',
    async (query) => {
      expect((await list(query)).status).toBe(400);
    },
  );
});

describe('sorting', () => {
  beforeEach(async () => {
    await seed([
      { firstName: 'Zoe', lastName: 'Adams', company: 'Mango', status: 'WON' },
      { firstName: 'Amy', lastName: 'Brown', company: null, status: 'NEW_LEAD' },
      { firstName: 'Ben', lastName: 'Adams', company: 'Apple', status: 'INTERESTED' },
      { firstName: 'Cat', lastName: 'Cole', company: 'banana', status: 'CONTACTED' },
    ]);
  });

  it('defaults to newest first', async () => {
    expect(names(await list())).toEqual(['Cat Cole', 'Ben Adams', 'Amy Brown', 'Zoe Adams']);
  });

  it('sorts by name (last, then first) in both directions', async () => {
    expect(names(await list('?sort=name'))).toEqual([
      'Ben Adams',
      'Zoe Adams',
      'Amy Brown',
      'Cat Cole',
    ]);
    expect(names(await list('?sort=name&order=desc'))).toEqual([
      'Cat Cole',
      'Amy Brown',
      'Zoe Adams',
      'Ben Adams',
    ]);
  });

  it('sorts by company with customers without one last, either way', async () => {
    const asc = (await list('?sort=company')).body.data.map((c) => c.company);
    const desc = (await list('?sort=company&order=desc')).body.data.map((c) => c.company);

    expect(asc.at(-1)).toBeNull();
    expect(desc.at(-1)).toBeNull();
    expect(asc.slice(0, 3).map((c) => c?.toLowerCase())).toEqual(['apple', 'banana', 'mango']);
  });

  it('sorts names the way people expect, not by byte value', async () => {
    await resetDatabase();
    const authed = await createAuthedUser();
    auth = authed.auth;
    userId = authed.user.id;
    await seed([
      { firstName: 'A', lastName: 'Zhang' },
      { firstName: 'A', lastName: 'de Silva' },
      { firstName: 'A', lastName: 'Ölsen' },
      { firstName: 'A', lastName: "O'Brien" },
      { firstName: 'A', lastName: 'adams' },
      { firstName: 'A', lastName: 'Mann' },
    ]);

    const order = (await list('?sort=name')).body.data.map((c) => c.lastName);
    // Byte order would give: Mann, O'Brien, Zhang, adams, de Silva, Ölsen
    expect(order).toEqual(['adams', 'de Silva', 'Mann', "O'Brien", 'Ölsen', 'Zhang']);
  });

  it('sorts by status in pipeline order', async () => {
    expect(names(await list('?sort=status'))).toEqual([
      'Amy Brown',
      'Cat Cole',
      'Ben Adams',
      'Zoe Adams',
    ]);
  });

  it('sorts by last updated', async () => {
    const amy = await prisma.customer.findFirstOrThrow({ where: { firstName: 'Amy' } });
    await request(app).patch(`/api/v1/customers/${amy.id}`).set(auth).send({ status: 'WON' });

    expect(names(await list('?sort=updatedAt'))[0]).toBe('Amy Brown');
  });

  it('keeps a stable order for identical values', async () => {
    await seed(Array.from({ length: 6 }, () => ({ firstName: 'Same', lastName: 'Name' })));

    const first = (await list('?sort=name&pageSize=100')).body.data.map((c) => c.id);
    const second = (await list('?sort=name&pageSize=100')).body.data.map((c) => c.id);
    expect(second).toEqual(first);
  });

  it.each(['?sort=email', '?order=sideways'])('rejects %s', async (query) => {
    expect((await list(query)).status).toBe(400);
  });
});
