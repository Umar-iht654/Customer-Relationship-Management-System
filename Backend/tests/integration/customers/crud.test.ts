import type { Express } from 'express';
import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../../src/app.js';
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

const create = (body: object, headers = auth) =>
  request(app).post('/api/v1/customers').set(headers).send(body);

const MISSING_ID = '01937b8e-1c2d-7a3b-8c4d-5e6f7a8b9c0d';

describe('authentication', () => {
  it.each([
    ['get', '/api/v1/customers'],
    ['post', '/api/v1/customers'],
    ['get', `/api/v1/customers/${MISSING_ID}`],
    ['patch', `/api/v1/customers/${MISSING_ID}`],
    ['delete', `/api/v1/customers/${MISSING_ID}`],
    ['post', `/api/v1/customers/${MISSING_ID}/restore`],
  ] as const)('%s %s requires a logged-in user', async (method, path) => {
    const res = await request(app)[method](path);
    expect(res.status).toBe(401);
  });
});

describe('POST /customers', () => {
  it('creates a customer with defaults and returns it without warnings', async () => {
    const res = await create({ firstName: 'Jane', lastName: 'Doe' });

    expect(res.status).toBe(201);
    expect(res.body).toEqual({
      data: {
        id: expect.stringMatching(/^[0-9a-f-]{36}$/),
        firstName: 'Jane',
        lastName: 'Doe',
        email: null,
        phone: null,
        company: null,
        status: 'NEW_LEAD',
        source: 'OTHER',
        createdAt: expect.any(String),
        updatedAt: expect.any(String),
        deletedAt: null,
      },
      warnings: [],
    });
  });

  it('trims text, lower-cases the email and treats empty strings as empty', async () => {
    const res = await create({
      firstName: '  Jane ',
      lastName: ' Doe',
      email: ' Jane.Doe@Example.COM ',
      phone: ' +44 (0)7700 900-123 ',
      company: '',
      status: 'INTERESTED',
      source: 'REFERRAL',
    });

    expect(res.status).toBe(201);
    expect(res.body.data).toMatchObject({
      firstName: 'Jane',
      lastName: 'Doe',
      email: 'jane.doe@example.com',
      phone: '+44 (0)7700 900-123',
      company: null,
      status: 'INTERESTED',
      source: 'REFERRAL',
    });
  });

  it('assigns the customer to the logged-in user, ignoring ownership fields in the body', async () => {
    const other = await createAuthedUser();
    const res = await create({
      firstName: 'Jane',
      lastName: 'Doe',
      userId: other.user.id,
      id: MISSING_ID,
      deletedAt: new Date().toISOString(),
    });

    expect(res.status).toBe(201);
    expect(res.body.data.id).not.toBe(MISSING_ID);
    expect(res.body.data.deletedAt).toBeNull();
    const stored = await prisma.customer.findUniqueOrThrow({ where: { id: res.body.data.id } });
    expect(stored.userId).toBe(userId);
  });

  it('reports every invalid field', async () => {
    const res = await create({
      firstName: '',
      email: 'not-an-email',
      phone: 'call me maybe',
      company: 'x'.repeat(151),
      status: 'MAYBE',
      source: 'TELEPATHY',
    });

    expect(res.status).toBe(400);
    const paths = res.body.error.details.map((d: { path: string }) => d.path);
    expect(paths).toEqual(
      expect.arrayContaining([
        'body.firstName',
        'body.lastName',
        'body.email',
        'body.phone',
        'body.company',
        'body.status',
        'body.source',
      ]),
    );
  });
});

describe('duplicate email warnings', () => {
  it('warns (but still saves) when another active customer has the email, ignoring case', async () => {
    const first = await create({
      firstName: 'Amelia',
      lastName: 'Clarke',
      email: 'shared@acme.com',
    });

    const res = await create({ firstName: 'Amy', lastName: 'Clarke', email: 'SHARED@acme.com' });

    expect(res.status).toBe(201);
    expect(res.body.warnings).toEqual([
      {
        code: 'DUPLICATE_EMAIL',
        message: 'shared@acme.com is already used by another customer: Amelia Clarke',
        details: {
          email: 'shared@acme.com',
          customers: [{ id: first.body.data.id, firstName: 'Amelia', lastName: 'Clarke' }],
        },
      },
    ]);
    expect(await prisma.customer.count({ where: { email: 'shared@acme.com' } })).toBe(2);
  });

  it('counts several existing duplicates', async () => {
    await create({ firstName: 'A', lastName: 'One', email: 'team@acme.com' });
    await create({ firstName: 'B', lastName: 'Two', email: 'team@acme.com' });

    const res = await create({ firstName: 'C', lastName: 'Three', email: 'team@acme.com' });

    expect(res.body.warnings[0].message).toBe(
      'team@acme.com is already used by 2 other customers: A One, B Two',
    );
  });

  it("ignores deleted customers and other users' customers", async () => {
    const deleted = await createTestCustomer(userId, {
      email: 'x@acme.com',
      deletedAt: new Date(),
    });
    const other = await createAuthedUser();
    await createTestCustomer(other.user.id, { email: 'x@acme.com' });

    const res = await create({ firstName: 'Jane', lastName: 'Doe', email: 'x@acme.com' });

    expect(res.body.warnings).toEqual([]);
    expect(deleted.id).toBeDefined();
  });

  it('does not warn about customers without an email', async () => {
    await create({ firstName: 'A', lastName: 'One' });
    const res = await create({ firstName: 'B', lastName: 'Two' });
    expect(res.body.warnings).toEqual([]);
  });
});

describe('GET /customers/:id', () => {
  it("returns the user's own customer", async () => {
    const customer = await createTestCustomer(userId, { firstName: 'Jane' });

    const res = await request(app).get(`/api/v1/customers/${customer.id}`).set(auth);

    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({ id: customer.id, firstName: 'Jane' });
  });

  it("returns 404 for another user's customer", async () => {
    const other = await createAuthedUser();
    const theirs = await createTestCustomer(other.user.id);

    const res = await request(app).get(`/api/v1/customers/${theirs.id}`).set(auth);

    expect(res.status).toBe(404);
    expect(res.body.error).toMatchObject({ code: 'NOT_FOUND', message: 'Customer not found' });
  });

  it('returns 404 for a deleted customer', async () => {
    const customer = await createTestCustomer(userId, { deletedAt: new Date() });
    expect((await request(app).get(`/api/v1/customers/${customer.id}`).set(auth)).status).toBe(404);
  });

  it('rejects an invalid id', async () => {
    const res = await request(app).get('/api/v1/customers/123').set(auth);
    expect(res.status).toBe(400);
    expect(res.body.error.details[0].path).toBe('params.id');
  });
});

describe('PATCH /customers/:id', () => {
  const patch = (id: string, body: object, headers = auth) =>
    request(app).patch(`/api/v1/customers/${id}`).set(headers).send(body);

  it('changes only the fields sent', async () => {
    const customer = await createTestCustomer(userId, {
      firstName: 'Jane',
      lastName: 'Doe',
      company: 'Acme',
      status: 'NEW_LEAD',
    });

    const res = await patch(customer.id, { status: 'PROPOSAL_SENT' });

    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({
      firstName: 'Jane',
      lastName: 'Doe',
      company: 'Acme',
      status: 'PROPOSAL_SENT',
    });
    expect(new Date(res.body.data.updatedAt).getTime()).toBeGreaterThan(
      customer.updatedAt.getTime(),
    );
    expect(res.body.warnings).toEqual([]);
  });

  it('clears optional fields with null or an empty string', async () => {
    const customer = await createTestCustomer(userId, {
      email: 'jane@acme.com',
      phone: '07700 900123',
      company: 'Acme',
    });

    const res = await patch(customer.id, { email: null, phone: '', company: '  ' });

    expect(res.body.data).toMatchObject({ email: null, phone: null, company: null });
  });

  it('rejects an empty update and clearing a required field', async () => {
    const customer = await createTestCustomer(userId);

    const empty = await patch(customer.id, {});
    expect(empty.status).toBe(400);
    expect(empty.body.error.details[0].message).toBe('Provide at least one field to update');

    const nullName = await patch(customer.id, { firstName: null });
    expect(nullName.status).toBe(400);
    expect(nullName.body.error.details[0].path).toBe('body.firstName');
  });

  it("can't touch another user's customer", async () => {
    const other = await createAuthedUser();
    const theirs = await createTestCustomer(other.user.id, { firstName: 'Original' });

    const res = await patch(theirs.id, { firstName: 'Hacked' });

    expect(res.status).toBe(404);
    const stored = await prisma.customer.findUniqueOrThrow({ where: { id: theirs.id } });
    expect(stored.firstName).toBe('Original');
  });

  it("can't update a deleted customer", async () => {
    const customer = await createTestCustomer(userId, { deletedAt: new Date() });
    expect((await patch(customer.id, { firstName: 'X' })).status).toBe(404);
  });

  it('ignores attempts to move the customer to another user', async () => {
    const other = await createAuthedUser();
    const customer = await createTestCustomer(userId);

    await patch(customer.id, { firstName: 'Still mine', userId: other.user.id });

    const stored = await prisma.customer.findUniqueOrThrow({ where: { id: customer.id } });
    expect(stored.userId).toBe(userId);
  });

  it('warns when the email is changed to one already in use, excluding the customer itself', async () => {
    const existing = await createTestCustomer(userId, {
      firstName: 'Amelia',
      lastName: 'Clarke',
      email: 'shared@acme.com',
    });
    const customer = await createTestCustomer(userId, { email: 'own@acme.com' });

    const changed = await patch(customer.id, { email: 'Shared@Acme.com' });
    expect(changed.body.warnings).toEqual([
      expect.objectContaining({
        code: 'DUPLICATE_EMAIL',
        details: {
          email: 'shared@acme.com',
          customers: [{ id: existing.id, firstName: 'Amelia', lastName: 'Clarke' }],
        },
      }),
    ]);

    // Re-saving its own email, or editing other fields, doesn't warn about itself.
    const own = await createTestCustomer(userId, { email: 'unique@acme.com' });
    expect((await patch(own.id, { email: 'unique@acme.com' })).body.warnings).toEqual([]);
    expect((await patch(customer.id, { status: 'WON' })).body.warnings).toEqual([]);
  });
});

describe('DELETE /customers/:id (soft delete)', () => {
  it('moves the customer to the trash but keeps it and its history', async () => {
    const customer = await createTestCustomer(userId);
    await prisma.contactHistory.create({
      data: {
        userId,
        customerId: customer.id,
        type: 'CALL',
        summary: 'Intro call',
        contactDate: new Date(),
      },
    });

    const res = await request(app).delete(`/api/v1/customers/${customer.id}`).set(auth);

    expect(res.status).toBe(204);
    expect((await request(app).get(`/api/v1/customers/${customer.id}`).set(auth)).status).toBe(404);
    const stored = await prisma.customer.findUniqueOrThrow({ where: { id: customer.id } });
    expect(stored.deletedAt).not.toBeNull();
    expect(await prisma.contactHistory.count({ where: { customerId: customer.id } })).toBe(1);
  });

  it('returns 404 when deleting twice', async () => {
    const customer = await createTestCustomer(userId);
    await request(app).delete(`/api/v1/customers/${customer.id}`).set(auth);

    expect((await request(app).delete(`/api/v1/customers/${customer.id}`).set(auth)).status).toBe(
      404,
    );
  });

  it("can't delete another user's customer", async () => {
    const other = await createAuthedUser();
    const theirs = await createTestCustomer(other.user.id);

    const res = await request(app).delete(`/api/v1/customers/${theirs.id}`).set(auth);

    expect(res.status).toBe(404);
    expect(
      (await prisma.customer.findUniqueOrThrow({ where: { id: theirs.id } })).deletedAt,
    ).toBeNull();
  });
});

describe('POST /customers/:id/restore', () => {
  const restore = (id: string, headers = auth) =>
    request(app).post(`/api/v1/customers/${id}/restore`).set(headers);

  it('brings a deleted customer back', async () => {
    const customer = await createTestCustomer(userId, { firstName: 'Back', deletedAt: new Date() });

    const res = await restore(customer.id);

    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({ id: customer.id, firstName: 'Back', deletedAt: null });
    expect((await request(app).get(`/api/v1/customers/${customer.id}`).set(auth)).status).toBe(200);
  });

  it('returns 404 for a customer that is not in the trash', async () => {
    const customer = await createTestCustomer(userId);
    expect((await restore(customer.id)).status).toBe(404);
  });

  it("can't restore another user's customer", async () => {
    const other = await createAuthedUser();
    const theirs = await createTestCustomer(other.user.id, { deletedAt: new Date() });

    expect((await restore(theirs.id)).status).toBe(404);
    expect(
      (await prisma.customer.findUniqueOrThrow({ where: { id: theirs.id } })).deletedAt,
    ).not.toBeNull();
  });

  it('warns if the email was taken while the customer was in the trash', async () => {
    const customer = await createTestCustomer(userId, {
      email: 'shared@acme.com',
      deletedAt: new Date(),
    });
    await createTestCustomer(userId, {
      firstName: 'New',
      lastName: 'Owner',
      email: 'shared@acme.com',
    });

    const res = await restore(customer.id);

    expect(res.body.warnings).toEqual([expect.objectContaining({ code: 'DUPLICATE_EMAIL' })]);
  });
});
