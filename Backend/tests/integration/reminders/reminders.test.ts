import type { Express } from 'express';
import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../../../src/app.js';
import { createTestCustomer, createTestReminder, prisma, resetDatabase } from '../../helpers/db.js';
import { createAuthedUser } from '../../helpers/session.js';

/*
 * The clock is frozen at 10:00 UTC on 15 June 2026: 11:00 in London (BST, UTC+1), the test
 * user's time zone. So "today" there ends at 23:00 UTC. Only `Date` is faked, so timers (and
 * with them supertest and Prisma) run normally. It's in the past relative to real time, so
 * the test sessions (created at the real time) are still valid.
 */
const NOW = new Date('2026-06-15T10:00:00.000Z');
const at = (iso: string) => new Date(iso);

let app: Express;
let auth: Record<string, string>;
let userId: string;
let customerId: string;

beforeEach(async () => {
  await resetDatabase();
  app = createApp();
  const authed = await createAuthedUser({ timezone: 'Europe/London' });
  auth = authed.auth;
  userId = authed.user.id;
  customerId = (await createTestCustomer(userId, { firstName: 'Jane', lastName: 'Doe' })).id;
  vi.useFakeTimers({ toFake: ['Date'], now: NOW });
});

afterEach(() => {
  vi.useRealTimers();
});

const MISSING_ID = '01937b8e-1c2d-7a3b-8c4d-5e6f7a8b9c0d';

const add = (body: object, customer = customerId) =>
  request(app).post(`/api/v1/customers/${customer}/reminders`).set(auth).send(body);
const list = (query = '') => request(app).get(`/api/v1/reminders${query}`).set(auth);
const titles = async (query = ''): Promise<string[]> =>
  ((await list(query)).body.data as { title: string }[]).map((r) => r.title);
const patch = (id: string, body: object) =>
  request(app).patch(`/api/v1/reminders/${id}`).set(auth).send(body);

/** Another user with their own customer and reminder. */
async function otherUsersReminder() {
  const other = await createAuthedUser();
  const theirCustomer = await createTestCustomer(other.user.id);
  const reminder = await createTestReminder(other.user.id, theirCustomer.id, { title: 'Private' });
  return { other, theirCustomer, reminder };
}

/** One open reminder in each bucket, plus a completed one. */
async function seedBuckets() {
  const make = (title: string, dueDate: string, completed = false) =>
    createTestReminder(userId, customerId, { title, dueDate: at(dueDate), completed });
  await make('Overdue yesterday', '2026-06-14T09:00:00Z');
  await make('Overdue this morning', '2026-06-15T08:00:00Z'); // earlier today: overdue
  await make('Later today', '2026-06-15T16:00:00Z');
  await make('Last thing today', '2026-06-15T22:30:00Z'); // 23:30 in London: still today
  await make('Just after midnight', '2026-06-15T23:30:00Z'); // 00:30 tomorrow in London
  await make('Next week', '2026-06-22T09:00:00Z');
  await make('Done', '2026-06-10T09:00:00Z', true);
  await make('Done recently', '2026-06-14T09:00:00Z', true);
}

describe('authentication', () => {
  it.each([
    ['get', '/api/v1/reminders'],
    ['get', '/api/v1/reminders/counts'],
    ['get', `/api/v1/reminders/${MISSING_ID}`],
    ['patch', `/api/v1/reminders/${MISSING_ID}`],
    ['delete', `/api/v1/reminders/${MISSING_ID}`],
    ['post', `/api/v1/customers/${MISSING_ID}/reminders`],
  ] as const)('%s %s requires a logged-in user', async (method, path) => {
    expect((await request(app)[method](path)).status).toBe(401);
  });
});

describe('POST /customers/:customerId/reminders', () => {
  it('adds an open reminder, with the customer', async () => {
    const res = await add({
      title: '  Call about the quote ',
      dueDate: '2026-06-16T09:30:00+01:00',
    });

    expect(res.status).toBe(201);
    expect(res.body.data).toEqual({
      id: expect.stringMatching(/^[0-9a-f-]{36}$/),
      customerId,
      title: 'Call about the quote',
      dueDate: '2026-06-16T08:30:00.000Z',
      completed: false,
      createdAt: expect.any(String),
      updatedAt: expect.any(String),
      customer: { id: customerId, firstName: 'Jane', lastName: 'Doe', company: null },
    });
  });

  it('allows a due date in the past (something already overdue)', async () => {
    expect((await add({ title: 'Late', dueDate: '2026-06-01T09:00:00Z' })).status).toBe(201);
  });

  it('reports every invalid field', async () => {
    const res = await add({ title: '   ', dueDate: '16/06/2026' });
    expect(res.status).toBe(400);
    expect(res.body.error.details.map((d: { path: string }) => d.path)).toEqual(
      expect.arrayContaining(['body.title', 'body.dueDate']),
    );
  });

  it('requires a time zone on the due date, and caps the title at 200 characters', async () => {
    expect((await add({ title: 'x', dueDate: '2026-06-16T09:00:00' })).status).toBe(400);
    expect((await add({ title: 'x'.repeat(201), dueDate: '2026-06-16T09:00:00Z' })).status).toBe(
      400,
    );
    expect((await add({ title: 'x'.repeat(200), dueDate: '2026-06-16T09:00:00Z' })).status).toBe(
      201,
    );
  });

  it("can't add a reminder to another user's customer, or a customer in the trash", async () => {
    const { theirCustomer } = await otherUsersReminder();
    expect(
      (await add({ title: 'Sneaky', dueDate: NOW.toISOString() }, theirCustomer.id)).status,
    ).toBe(404);
    await prisma.customer.update({ where: { id: customerId }, data: { deletedAt: NOW } });
    expect((await add({ title: 'x', dueDate: NOW.toISOString() })).status).toBe(404);
    expect(await prisma.reminder.count({ where: { title: 'Sneaky' } })).toBe(0);
  });

  it('ignores ownership and completion fields in the body', async () => {
    const { other, theirCustomer } = await otherUsersReminder();
    const res = await add({
      title: 'Mine',
      dueDate: NOW.toISOString(),
      completed: true,
      userId: other.user.id,
      customerId: theirCustomer.id,
    });

    expect(res.status).toBe(201);
    expect(res.body.data).toMatchObject({ customerId, completed: false });
    const stored = await prisma.reminder.findUniqueOrThrow({ where: { id: res.body.data.id } });
    expect(stored.userId).toBe(userId);
  });
});

describe('GET /reminders (views, in the account time zone)', () => {
  beforeEach(seedBuckets);

  it('lists open reminders soonest first by default', async () => {
    expect(await titles()).toEqual([
      'Overdue yesterday',
      'Overdue this morning',
      'Later today',
      'Last thing today',
      'Just after midnight',
      'Next week',
    ]);
  });

  it('splits open reminders into overdue, today and upcoming at the local day boundary', async () => {
    expect(await titles('?view=overdue')).toEqual(['Overdue yesterday', 'Overdue this morning']);
    expect(await titles('?view=today')).toEqual(['Later today', 'Last thing today']);
    expect(await titles('?view=upcoming')).toEqual(['Just after midnight', 'Next week']);
  });

  it('lists completed reminders most recently due first, and everything with view=all', async () => {
    expect(await titles('?view=completed')).toEqual(['Done recently', 'Done']);
    expect(await titles('?view=all')).toHaveLength(8);
  });

  it('uses the account time zone: the same moment is "tomorrow" in London but "today" in UTC', async () => {
    await prisma.user.update({ where: { id: userId }, data: { timezone: 'UTC' } });
    expect(await titles('?view=today')).toEqual([
      'Later today',
      'Last thing today',
      'Just after midnight',
    ]);
  });

  it('counts each view', async () => {
    const res = await request(app).get('/api/v1/reminders/counts').set(auth);
    expect(res.status).toBe(200);
    expect(res.body.data).toEqual({ overdue: 2, today: 2, upcoming: 2, open: 6, completed: 2 });
  });

  it('filters to one customer (lists and counts), and 404s for a customer not theirs', async () => {
    const other = await createTestCustomer(userId, { firstName: 'Bob' });
    await createTestReminder(userId, other.id, {
      title: "Bob's",
      dueDate: at('2026-06-15T12:00:00Z'),
    });

    expect(await titles(`?view=today&customerId=${other.id}`)).toEqual(["Bob's"]);
    const counts = await request(app)
      .get(`/api/v1/reminders/counts?customerId=${other.id}`)
      .set(auth);
    expect(counts.body.data).toEqual({ overdue: 0, today: 1, upcoming: 0, open: 1, completed: 0 });

    const { theirCustomer } = await otherUsersReminder();
    expect((await list(`?customerId=${theirCustomer.id}`)).status).toBe(404);
    expect(
      (await request(app).get(`/api/v1/reminders/counts?customerId=${theirCustomer.id}`).set(auth))
        .status,
    ).toBe(404);
  });

  it("never shows other users' reminders", async () => {
    await otherUsersReminder();
    expect(await titles('?view=all')).not.toContain('Private');
  });

  it('pages with a cursor, without gaps or duplicates', async () => {
    const seen: string[] = [];
    let cursor: string | null = null;
    do {
      const res = await list(`?view=all&limit=3${cursor ? `&cursor=${cursor}` : ''}`);
      expect(res.status).toBe(200);
      seen.push(...res.body.data.map((r: { title: string }) => r.title));
      cursor = res.body.meta.nextCursor;
    } while (cursor);
    expect(seen).toHaveLength(8);
    expect(new Set(seen).size).toBe(8);
  });

  it('rejects an unknown view or a bad cursor', async () => {
    expect((await list('?view=someday')).status).toBe(400);
    expect((await list('?cursor=nope')).status).toBe(400);
  });
});

describe('GET /reminders/:id', () => {
  it("returns the user's own reminder, and 404 for anyone else's or a deleted one", async () => {
    const mine = await createTestReminder(userId, customerId, { title: 'Mine' });
    const deleted = await createTestReminder(userId, customerId, { deletedAt: NOW });
    const { reminder: theirs } = await otherUsersReminder();

    const res = await request(app).get(`/api/v1/reminders/${mine.id}`).set(auth);
    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({ id: mine.id, title: 'Mine' });
    for (const id of [deleted.id, theirs.id]) {
      expect((await request(app).get(`/api/v1/reminders/${id}`).set(auth)).status).toBe(404);
    }
  });
});

describe('PATCH /reminders/:id', () => {
  it('completes and reopens a reminder', async () => {
    const reminder = await createTestReminder(userId, customerId, {
      dueDate: at('2026-06-14T09:00:00Z'),
    });

    const done = await patch(reminder.id, { completed: true });
    expect(done.status).toBe(200);
    expect(done.body.data.completed).toBe(true);
    expect(await titles('?view=overdue')).toEqual([]);
    expect(await titles('?view=completed')).toEqual(['Follow up']);

    expect((await patch(reminder.id, { completed: false })).body.data.completed).toBe(false);
    expect(await titles('?view=overdue')).toEqual(['Follow up']);
  });

  it('changes only the fields sent: title and due date', async () => {
    const reminder = await createTestReminder(userId, customerId, {
      title: 'Old title',
      dueDate: at('2026-06-20T09:00:00Z'),
    });

    const res = await patch(reminder.id, { dueDate: '2026-06-21T10:00:00+01:00' });
    expect(res.body.data).toMatchObject({
      title: 'Old title',
      dueDate: '2026-06-21T09:00:00.000Z',
      completed: false,
    });
    expect((await patch(reminder.id, { title: ' New title ' })).body.data).toMatchObject({
      title: 'New title',
      dueDate: '2026-06-21T09:00:00.000Z',
    });
  });

  it('rejects an empty update or invalid values', async () => {
    const reminder = await createTestReminder(userId, customerId);
    expect((await patch(reminder.id, {})).status).toBe(400);
    expect((await patch(reminder.id, { title: '' })).status).toBe(400);
    expect((await patch(reminder.id, { completed: 'yes' })).status).toBe(400);
    expect((await patch(reminder.id, { dueDate: 'tomorrow' })).status).toBe(400);
  });

  it("can't move a reminder to another customer or user", async () => {
    const { other, theirCustomer } = await otherUsersReminder();
    const reminder = await createTestReminder(userId, customerId);
    await patch(reminder.id, {
      title: 'Moved?',
      customerId: theirCustomer.id,
      userId: other.user.id,
    });
    expect(await prisma.reminder.findUniqueOrThrow({ where: { id: reminder.id } })).toMatchObject({
      userId,
      customerId,
      title: 'Moved?',
    });
  });

  it("can't edit another user's reminder, a deleted one, or one whose customer is in the trash", async () => {
    const { reminder: theirs } = await otherUsersReminder();
    const deleted = await createTestReminder(userId, customerId, { deletedAt: NOW });
    const trashed = await createTestCustomer(userId, { deletedAt: NOW });
    const hidden = await createTestReminder(userId, trashed.id);

    for (const id of [theirs.id, deleted.id, hidden.id]) {
      expect((await patch(id, { completed: true })).status).toBe(404);
    }
    expect((await prisma.reminder.findUniqueOrThrow({ where: { id: theirs.id } })).completed).toBe(
      false,
    );
  });
});

describe('DELETE /reminders/:id (soft delete)', () => {
  it('hides the reminder but keeps it in the database, and 404s the second time', async () => {
    const reminder = await createTestReminder(userId, customerId);

    expect((await request(app).delete(`/api/v1/reminders/${reminder.id}`).set(auth)).status).toBe(
      204,
    );
    expect(await titles('?view=all')).toEqual([]);
    expect(
      (await prisma.reminder.findUniqueOrThrow({ where: { id: reminder.id } })).deletedAt,
    ).toBeInstanceOf(Date);
    expect((await request(app).delete(`/api/v1/reminders/${reminder.id}`).set(auth)).status).toBe(
      404,
    );
  });

  it("can't delete another user's reminder", async () => {
    const { reminder } = await otherUsersReminder();
    expect((await request(app).delete(`/api/v1/reminders/${reminder.id}`).set(auth)).status).toBe(
      404,
    );
    expect(
      (await prisma.reminder.findUniqueOrThrow({ where: { id: reminder.id } })).deletedAt,
    ).toBeNull();
  });
});

describe('customer trash', () => {
  it("hides a trashed customer's reminders (lists and counts) and brings them back on restore", async () => {
    await createTestReminder(userId, customerId, {
      title: 'Kept',
      dueDate: at('2026-06-14T09:00:00Z'),
    });
    const overdueCount = async (): Promise<number> =>
      (
        (await request(app).get('/api/v1/reminders/counts').set(auth)).body.data as {
          overdue: number;
        }
      ).overdue;

    await request(app).delete(`/api/v1/customers/${customerId}`).set(auth);
    expect(await titles('?view=all')).toEqual([]);
    expect(await overdueCount()).toBe(0);

    await request(app).post(`/api/v1/customers/${customerId}/restore`).set(auth);
    expect(await titles('?view=all')).toEqual(['Kept']);
    expect(await overdueCount()).toBe(1);
  });
});
