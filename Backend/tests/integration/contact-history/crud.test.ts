import type { Express } from 'express';
import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../../src/app.js';
import {
  createTestContactHistory,
  createTestCustomer,
  prisma,
  resetDatabase,
} from '../../helpers/db.js';
import { createAuthedUser } from '../../helpers/session.js';

let app: Express;
let auth: Record<string, string>;
let userId: string;
let customerId: string;

beforeEach(async () => {
  await resetDatabase();
  app = createApp();
  const authed = await createAuthedUser();
  auth = authed.auth;
  userId = authed.user.id;
  customerId = (await createTestCustomer(userId, { firstName: 'Jane', lastName: 'Doe' })).id;
});

const MISSING_ID = '01937b8e-1c2d-7a3b-8c4d-5e6f7a8b9c0d';

const record = (body: object, customer = customerId, headers = auth) =>
  request(app).post(`/api/v1/customers/${customer}/contact-history`).set(headers).send(body);

/** Another user with their own customer and interaction. */
async function otherUsersEntry() {
  const other = await createAuthedUser();
  const theirCustomer = await createTestCustomer(other.user.id);
  const entry = await createTestContactHistory(other.user.id, theirCustomer.id, {
    summary: 'Private',
  });
  return { other, theirCustomer, entry };
}

describe('authentication', () => {
  it.each([
    ['get', '/api/v1/contact-history'],
    ['get', `/api/v1/contact-history/${MISSING_ID}`],
    ['patch', `/api/v1/contact-history/${MISSING_ID}`],
    ['delete', `/api/v1/contact-history/${MISSING_ID}`],
    ['get', `/api/v1/customers/${MISSING_ID}/contact-history`],
    ['post', `/api/v1/customers/${MISSING_ID}/contact-history`],
  ] as const)('%s %s requires a logged-in user', async (method, path) => {
    expect((await request(app)[method](path)).status).toBe(401);
  });
});

describe('POST /customers/:customerId/contact-history', () => {
  it('records an interaction and returns it with the customer', async () => {
    const res = await record({
      type: 'MEETING',
      summary: '  Discussed the redesign ',
      outcome: 'Sending a proposal',
      contactDate: '2026-12-01T14:30:00+01:00',
    });

    expect(res.status).toBe(201);
    expect(res.body.data).toEqual({
      id: expect.stringMatching(/^[0-9a-f-]{36}$/),
      customerId,
      type: 'MEETING',
      summary: 'Discussed the redesign',
      outcome: 'Sending a proposal',
      contactDate: '2026-12-01T13:30:00.000Z',
      createdAt: expect.any(String),
      updatedAt: expect.any(String),
      customer: { id: customerId, firstName: 'Jane', lastName: 'Doe', company: null },
    });
  });

  it('defaults the contact date to now and an empty outcome to null', async () => {
    const before = Date.now();
    const res = await record({ type: 'CALL', summary: 'Quick call', outcome: '' });

    expect(res.status).toBe(201);
    expect(res.body.data.outcome).toBeNull();
    const at = new Date(res.body.data.contactDate).getTime();
    expect(at).toBeGreaterThanOrEqual(before - 1000);
    expect(at).toBeLessThanOrEqual(Date.now() + 1000);
  });

  it('accepts a date a few minutes ahead (clock drift) but not the future', async () => {
    const soon = new Date(Date.now() + 2 * 60 * 1000).toISOString();
    const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();

    expect((await record({ type: 'CALL', summary: 'x', contactDate: soon })).status).toBe(201);
    const future = await record({ type: 'CALL', summary: 'x', contactDate: tomorrow });
    expect(future.status).toBe(400);
    expect(future.body.error.details).toEqual([
      { path: 'body.contactDate', message: 'cannot be in the future' },
    ]);
  });

  it('reports every invalid field', async () => {
    const res = await record({
      type: 'CARRIER_PIGEON',
      summary: '   ',
      outcome: 'x'.repeat(1001),
      contactDate: '10/12/2026',
    });

    expect(res.status).toBe(400);
    const paths = res.body.error.details.map((d: { path: string }) => d.path);
    expect(paths).toEqual(
      expect.arrayContaining(['body.type', 'body.summary', 'body.outcome', 'body.contactDate']),
    );
  });

  it('requires a time zone on the date so the moment is unambiguous', async () => {
    const res = await record({ type: 'CALL', summary: 'x', contactDate: '2026-12-01T14:30:00' });
    expect(res.status).toBe(400);
  });

  it('caps the summary at 2,000 characters', async () => {
    expect((await record({ type: 'CALL', summary: 'x'.repeat(2000) })).status).toBe(201);
    expect((await record({ type: 'CALL', summary: 'x'.repeat(2001) })).status).toBe(400);
  });

  it("can't record against another user's customer", async () => {
    const { theirCustomer } = await otherUsersEntry();

    const res = await record({ type: 'CALL', summary: 'Sneaky' }, theirCustomer.id);

    expect(res.status).toBe(404);
    expect(res.body.error.message).toBe('Customer not found');
    expect(await prisma.contactHistory.count({ where: { summary: 'Sneaky' } })).toBe(0);
  });

  it("can't record against a customer in the trash", async () => {
    const binned = await createTestCustomer(userId, { deletedAt: new Date() });
    expect((await record({ type: 'CALL', summary: 'x' }, binned.id)).status).toBe(404);
  });

  it('ignores ownership fields in the body', async () => {
    const { other } = await otherUsersEntry();
    const res = await record({
      type: 'CALL',
      summary: 'Mine',
      userId: other.user.id,
      customerId: MISSING_ID,
      deletedAt: new Date().toISOString(),
    });

    expect(res.status).toBe(201);
    const stored = await prisma.contactHistory.findUniqueOrThrow({
      where: { id: res.body.data.id },
    });
    expect(stored).toMatchObject({ userId, customerId, deletedAt: null });
  });
});

describe('GET /contact-history/:id', () => {
  it("returns the user's own entry", async () => {
    const entry = await createTestContactHistory(userId, customerId, { summary: 'Hello' });

    const res = await request(app).get(`/api/v1/contact-history/${entry.id}`).set(auth);

    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({ id: entry.id, summary: 'Hello', customerId });
  });

  it("returns 404 for another user's entry", async () => {
    const { entry } = await otherUsersEntry();
    const res = await request(app).get(`/api/v1/contact-history/${entry.id}`).set(auth);

    expect(res.status).toBe(404);
    expect(res.body.error.message).toBe('Contact history entry not found');
  });

  it('returns 404 for a deleted entry, or an entry of a customer in the trash', async () => {
    const deleted = await createTestContactHistory(userId, customerId, { deletedAt: new Date() });
    const binnedCustomer = await createTestCustomer(userId, { deletedAt: new Date() });
    const hidden = await createTestContactHistory(userId, binnedCustomer.id);

    for (const id of [deleted.id, hidden.id]) {
      expect((await request(app).get(`/api/v1/contact-history/${id}`).set(auth)).status).toBe(404);
    }
  });
});

describe('PATCH /contact-history/:id', () => {
  const patch = (id: string, body: object) =>
    request(app).patch(`/api/v1/contact-history/${id}`).set(auth).send(body);

  it('changes only the fields sent', async () => {
    const entry = await createTestContactHistory(userId, customerId, {
      type: 'CALL',
      summary: 'Original',
      outcome: 'Left voicemail',
    });

    const res = await patch(entry.id, { outcome: 'Called back, interested' });

    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({
      type: 'CALL',
      summary: 'Original',
      outcome: 'Called back, interested',
    });
    expect(new Date(res.body.data.updatedAt).getTime()).toBeGreaterThan(entry.updatedAt.getTime());
  });

  it('can correct the type and date, and clear the outcome', async () => {
    const entry = await createTestContactHistory(userId, customerId, { outcome: 'x' });

    const res = await patch(entry.id, {
      type: 'EMAIL',
      contactDate: '2026-11-30T09:00:00Z',
      outcome: null,
    });

    expect(res.body.data).toMatchObject({
      type: 'EMAIL',
      contactDate: '2026-11-30T09:00:00.000Z',
      outcome: null,
    });
  });

  it('rejects an empty update, a blank summary and a future date', async () => {
    const entry = await createTestContactHistory(userId, customerId);
    const future = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();

    expect((await patch(entry.id, {})).status).toBe(400);
    expect((await patch(entry.id, { summary: ' ' })).status).toBe(400);
    expect((await patch(entry.id, { contactDate: future })).status).toBe(400);
  });

  it("can't move an entry to another customer or user", async () => {
    const otherCustomer = await createTestCustomer(userId);
    const { other } = await otherUsersEntry();
    const entry = await createTestContactHistory(userId, customerId);

    await patch(entry.id, {
      summary: 'Edited',
      customerId: otherCustomer.id,
      userId: other.user.id,
    });

    const stored = await prisma.contactHistory.findUniqueOrThrow({ where: { id: entry.id } });
    expect(stored).toMatchObject({ summary: 'Edited', customerId, userId });
  });

  it("can't edit another user's entry", async () => {
    const { entry } = await otherUsersEntry();

    expect((await patch(entry.id, { summary: 'Hacked' })).status).toBe(404);
    const stored = await prisma.contactHistory.findUniqueOrThrow({ where: { id: entry.id } });
    expect(stored.summary).toBe('Private');
  });

  it("can't edit a deleted entry or one whose customer is in the trash", async () => {
    const deleted = await createTestContactHistory(userId, customerId, { deletedAt: new Date() });
    const binnedCustomer = await createTestCustomer(userId, { deletedAt: new Date() });
    const hidden = await createTestContactHistory(userId, binnedCustomer.id);

    expect((await patch(deleted.id, { summary: 'x' })).status).toBe(404);
    expect((await patch(hidden.id, { summary: 'x' })).status).toBe(404);
  });
});

describe('DELETE /contact-history/:id (soft delete)', () => {
  it('hides the entry but keeps it in the database', async () => {
    const entry = await createTestContactHistory(userId, customerId);

    const res = await request(app).delete(`/api/v1/contact-history/${entry.id}`).set(auth);

    expect(res.status).toBe(204);
    expect((await request(app).get(`/api/v1/contact-history/${entry.id}`).set(auth)).status).toBe(
      404,
    );
    const timeline = await request(app)
      .get(`/api/v1/customers/${customerId}/contact-history`)
      .set(auth);
    expect(timeline.body.data).toEqual([]);
    const stored = await prisma.contactHistory.findUniqueOrThrow({ where: { id: entry.id } });
    expect(stored.deletedAt).not.toBeNull();
  });

  it('returns 404 when deleting twice', async () => {
    const entry = await createTestContactHistory(userId, customerId);
    await request(app).delete(`/api/v1/contact-history/${entry.id}`).set(auth);

    expect(
      (await request(app).delete(`/api/v1/contact-history/${entry.id}`).set(auth)).status,
    ).toBe(404);
  });

  it("can't delete another user's entry", async () => {
    const { entry } = await otherUsersEntry();

    expect(
      (await request(app).delete(`/api/v1/contact-history/${entry.id}`).set(auth)).status,
    ).toBe(404);
    const stored = await prisma.contactHistory.findUniqueOrThrow({ where: { id: entry.id } });
    expect(stored.deletedAt).toBeNull();
  });
});

describe('customer trash', () => {
  it("hides a deleted customer's history and brings it back on restore", async () => {
    await createTestContactHistory(userId, customerId, { summary: 'Before deletion' });
    const feed = () => request(app).get('/api/v1/contact-history').set(auth);

    await request(app).delete(`/api/v1/customers/${customerId}`).set(auth);
    expect((await feed()).body.data).toEqual([]);
    expect(
      (await request(app).get(`/api/v1/customers/${customerId}/contact-history`).set(auth)).status,
    ).toBe(404);

    await request(app).post(`/api/v1/customers/${customerId}/restore`).set(auth);
    expect((await feed()).body.data.map((e: { summary: string }) => e.summary)).toEqual([
      'Before deletion',
    ]);
  });
});
