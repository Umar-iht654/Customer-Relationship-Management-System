import type { Express } from 'express';
import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../../src/app.js';
import { createTestCustomer, createTestNote, prisma, resetDatabase } from '../../helpers/db.js';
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
  customerId = (await createTestCustomer(userId)).id;
});

const MISSING_ID = '01937b8e-1c2d-7a3b-8c4d-5e6f7a8b9c0d';

const add = (body: object, customer = customerId, headers = auth) =>
  request(app).post(`/api/v1/customers/${customer}/notes`).set(headers).send(body);
const list = (query = '', customer = customerId) =>
  request(app).get(`/api/v1/customers/${customer}/notes${query}`).set(auth);
const edit = (id: string, body: object, headers = auth) =>
  request(app).patch(`/api/v1/notes/${id}`).set(headers).send(body);

/** Another user with their own customer and note. */
async function otherUsersNote() {
  const other = await createAuthedUser();
  const theirCustomer = await createTestCustomer(other.user.id);
  const note = await createTestNote(other.user.id, theirCustomer.id, { content: 'Private' });
  return { other, theirCustomer, note };
}

describe('authentication', () => {
  it.each([
    ['get', `/api/v1/notes/${MISSING_ID}`],
    ['patch', `/api/v1/notes/${MISSING_ID}`],
    ['delete', `/api/v1/notes/${MISSING_ID}`],
    ['get', `/api/v1/customers/${MISSING_ID}/notes`],
    ['post', `/api/v1/customers/${MISSING_ID}/notes`],
  ] as const)('%s %s requires a logged-in user', async (method, path) => {
    expect((await request(app)[method](path)).status).toBe(401);
  });
});

describe('POST /customers/:customerId/notes', () => {
  it('adds a note, unedited, keeping its line breaks', async () => {
    const res = await add({
      content: '  Prefers calls after 2pm.\r\n\r\n  Decision maker: Sarah\n\n',
    });

    expect(res.status).toBe(201);
    expect(res.body.data).toEqual({
      id: expect.stringMatching(/^[0-9a-f-]{36}$/),
      customerId,
      // Windows line endings normalised, ends trimmed, inner spacing kept.
      content: 'Prefers calls after 2pm.\n\n  Decision maker: Sarah',
      createdAt: expect.any(String),
      updatedAt: expect.any(String),
      editedAt: null,
    });
    expect(res.body.data.updatedAt).toBe(res.body.data.createdAt);
  });

  it('rejects an empty or whitespace-only note, and one over 10,000 characters', async () => {
    for (const content of ['', ' \n\t ', 'x'.repeat(10_001)]) {
      const res = await add({ content });
      expect(res.status).toBe(400);
      expect(res.body.error.details.map((d: { path: string }) => d.path)).toContain('body.content');
    }
    expect((await add({})).status).toBe(400);
    expect((await add({ content: 'x'.repeat(10_000) })).status).toBe(201);
  });

  it("can't add a note to another user's customer", async () => {
    const { theirCustomer } = await otherUsersNote();
    expect((await add({ content: 'Sneaky' }, theirCustomer.id)).status).toBe(404);
    expect(await prisma.note.count({ where: { content: 'Sneaky' } })).toBe(0);
  });

  it("can't add a note to a customer in the trash, or one that doesn't exist", async () => {
    await prisma.customer.update({ where: { id: customerId }, data: { deletedAt: new Date() } });
    expect((await add({ content: 'x' })).status).toBe(404);
    expect((await add({ content: 'x' }, MISSING_ID)).status).toBe(404);
  });

  it('ignores ownership fields in the body', async () => {
    const { other, theirCustomer } = await otherUsersNote();
    const res = await add({
      content: 'Mine',
      userId: other.user.id,
      customerId: theirCustomer.id,
      createdAt: '2020-01-01T00:00:00Z',
    });

    expect(res.status).toBe(201);
    expect(res.body.data.customerId).toBe(customerId);
    expect(res.body.data.createdAt).not.toBe('2020-01-01T00:00:00.000Z');
    const stored = await prisma.note.findUniqueOrThrow({ where: { id: res.body.data.id } });
    expect(stored.userId).toBe(userId);
  });
});

describe('GET /customers/:customerId/notes', () => {
  it("lists the customer's notes, newest first", async () => {
    const otherCustomer = await createTestCustomer(userId);
    await createTestNote(userId, customerId, {
      content: 'Older',
      createdAt: new Date('2026-01-01T09:00:00Z'),
      updatedAt: new Date('2026-01-01T09:00:00Z'),
    });
    await createTestNote(userId, customerId, {
      content: 'Newer',
      createdAt: new Date('2026-02-01T09:00:00Z'),
      updatedAt: new Date('2026-02-01T09:00:00Z'),
    });
    await createTestNote(userId, otherCustomer.id, { content: 'Someone else' });

    const res = await list();

    expect(res.status).toBe(200);
    expect(res.body.data.map((n: { content: string }) => n.content)).toEqual(['Newer', 'Older']);
    expect(res.body.meta).toEqual({ limit: 20, hasMore: false, nextCursor: null });
  });

  it('pages with a cursor, without gaps or duplicates', async () => {
    const base = Date.parse('2026-03-01T09:00:00Z');
    for (let i = 0; i < 5; i += 1) {
      const at = new Date(base + i * 60_000);
      await createTestNote(userId, customerId, {
        content: `Note ${i}`,
        createdAt: at,
        updatedAt: at,
      });
    }
    // Two notes at the very same moment: the id breaks the tie.
    const tie = new Date(base + 2 * 60_000);
    await createTestNote(userId, customerId, { content: 'Tie', createdAt: tie, updatedAt: tie });

    const seen: string[] = [];
    let cursor: string | null = null;
    do {
      const res = await list(`?limit=2${cursor ? `&cursor=${cursor}` : ''}`);
      expect(res.status).toBe(200);
      expect(res.body.data.length).toBeLessThanOrEqual(2);
      seen.push(...res.body.data.map((n: { content: string }) => n.content));
      cursor = res.body.meta.nextCursor;
      expect(res.body.meta.hasMore).toBe(cursor !== null);
    } while (cursor);

    expect(seen).toHaveLength(6);
    expect(new Set(seen).size).toBe(6);
    expect(seen.slice(0, 2)).toEqual(['Note 4', 'Note 3']);
    expect(seen.at(-1)).toBe('Note 0');
  });

  it('rejects a bad cursor or limit', async () => {
    expect((await list('?cursor=not-a-cursor')).status).toBe(400);
    expect((await list('?limit=0')).status).toBe(400);
    expect((await list('?limit=101')).status).toBe(400);
  });

  it("returns 404 for another user's customer, and never leaks their notes", async () => {
    const { theirCustomer } = await otherUsersNote();
    expect((await list('', theirCustomer.id)).status).toBe(404);
    expect((await list()).body.data).toEqual([]);
  });
});

describe('GET /notes/:id', () => {
  it("returns the user's own note", async () => {
    const note = await createTestNote(userId, customerId, { content: 'Hello' });
    const res = await request(app).get(`/api/v1/notes/${note.id}`).set(auth);
    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({ id: note.id, content: 'Hello', editedAt: null });
  });

  it("returns 404 for another user's note, a deleted note, or a malformed id", async () => {
    const { note } = await otherUsersNote();
    const deleted = await createTestNote(userId, customerId, { deletedAt: new Date() });
    expect((await request(app).get(`/api/v1/notes/${note.id}`).set(auth)).status).toBe(404);
    expect((await request(app).get(`/api/v1/notes/${deleted.id}`).set(auth)).status).toBe(404);
    expect((await request(app).get('/api/v1/notes/not-a-uuid').set(auth)).status).toBe(400);
  });
});

describe('PATCH /notes/:id', () => {
  it('changes the content and marks the note as edited', async () => {
    const created = (await add({ content: 'First draft' })).body.data;

    const res = await edit(created.id, { content: 'Second draft\nwith a new line' });

    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({
      id: created.id,
      content: 'Second draft\nwith a new line',
      createdAt: created.createdAt,
    });
    expect(res.body.data.editedAt).toBe(res.body.data.updatedAt);
    expect(Date.parse(res.body.data.editedAt)).toBeGreaterThan(Date.parse(created.createdAt));
    // The list shows the edit too.
    expect((await list()).body.data[0]).toMatchObject({ editedAt: res.body.data.editedAt });
  });

  it('saving the same content (ignoring surrounding space) is not an edit', async () => {
    const created = (await add({ content: 'Unchanged' })).body.data;

    const res = await edit(created.id, { content: '  Unchanged \n' });

    expect(res.status).toBe(200);
    expect(res.body.data).toEqual(created);
  });

  it('rejects empty content', async () => {
    const note = await createTestNote(userId, customerId);
    expect((await edit(note.id, { content: '   ' })).status).toBe(400);
    expect((await edit(note.id, {})).status).toBe(400);
  });

  it("can't move a note to another customer or user", async () => {
    const { other, theirCustomer } = await otherUsersNote();
    const note = await createTestNote(userId, customerId);

    await edit(note.id, { content: 'Moved?', customerId: theirCustomer.id, userId: other.user.id });

    const stored = await prisma.note.findUniqueOrThrow({ where: { id: note.id } });
    expect(stored).toMatchObject({ userId, customerId, content: 'Moved?' });
  });

  it("can't edit another user's note, a deleted note, or one whose customer is in the trash", async () => {
    const { note: theirs } = await otherUsersNote();
    const deleted = await createTestNote(userId, customerId, { deletedAt: new Date() });
    const trashedCustomer = await createTestCustomer(userId, { deletedAt: new Date() });
    const hidden = await createTestNote(userId, trashedCustomer.id);

    for (const id of [theirs.id, deleted.id, hidden.id]) {
      expect((await edit(id, { content: 'Changed' })).status).toBe(404);
    }
    expect(await prisma.note.findUniqueOrThrow({ where: { id: theirs.id } })).toMatchObject({
      content: 'Private',
    });
  });
});

describe('DELETE /notes/:id (soft delete)', () => {
  it('hides the note but keeps it in the database', async () => {
    const note = await createTestNote(userId, customerId, { content: 'Gone soon' });

    const res = await request(app).delete(`/api/v1/notes/${note.id}`).set(auth);

    expect(res.status).toBe(204);
    expect((await list()).body.data).toEqual([]);
    const stored = await prisma.note.findUniqueOrThrow({ where: { id: note.id } });
    expect(stored.deletedAt).toBeInstanceOf(Date);
  });

  it('returns 404 when deleting twice', async () => {
    const note = await createTestNote(userId, customerId);
    await request(app).delete(`/api/v1/notes/${note.id}`).set(auth);
    expect((await request(app).delete(`/api/v1/notes/${note.id}`).set(auth)).status).toBe(404);
  });

  it("can't delete another user's note", async () => {
    const { note } = await otherUsersNote();
    expect((await request(app).delete(`/api/v1/notes/${note.id}`).set(auth)).status).toBe(404);
    const stored = await prisma.note.findUniqueOrThrow({ where: { id: note.id } });
    expect(stored.deletedAt).toBeNull();
  });
});

describe('customer trash', () => {
  it("hides a trashed customer's notes and brings them back on restore", async () => {
    await createTestNote(userId, customerId, { content: 'Kept safe' });

    await request(app).delete(`/api/v1/customers/${customerId}`).set(auth);
    expect((await list()).status).toBe(404);

    await request(app).post(`/api/v1/customers/${customerId}/restore`).set(auth);
    expect((await list()).body.data.map((n: { content: string }) => n.content)).toEqual([
      'Kept safe',
    ]);
  });
});
