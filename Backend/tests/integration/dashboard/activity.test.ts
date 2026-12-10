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

const activity = (query = '') => getJson(app, `/api/v1/dashboard/activity${query}`, auth);
type Item = {
  kind: string;
  at: string;
  customer: { firstName: string };
  contact: { summary: string } | null;
};
const describeItems = (items: Item[]) =>
  items.map((i) => `${i.kind}:${i.contact?.summary ?? i.customer.firstName}`);

describe('GET /dashboard/activity', () => {
  it('merges interactions and new customers, newest first', async () => {
    const jane = await customer(userId, { firstName: 'Jane', createdAt: daysAgo(10) });
    await customer(userId, { firstName: 'Omar', createdAt: daysAgo(2) });
    await interaction(userId, jane.id, daysAgo(1), { summary: 'Follow-up call', type: 'CALL' });
    await interaction(userId, jane.id, daysAgo(5), { summary: 'Intro email', type: 'EMAIL' });

    const { status, body } = await activity();

    expect(status).toBe(200);
    expect(describeItems(body.data)).toEqual([
      'CONTACT_RECORDED:Follow-up call',
      'CUSTOMER_ADDED:Omar',
      'CONTACT_RECORDED:Intro email',
      'CUSTOMER_ADDED:Jane',
    ]);
    expect(body.data[0]).toMatchObject({
      at: daysAgo(1).toISOString(),
      customer: { firstName: 'Jane', status: 'NEW_LEAD' },
      contact: { type: 'CALL', summary: 'Follow-up call', outcome: null },
    });
  });

  it('returns 10 items by default and honours limit', async () => {
    for (let i = 0; i < 8; i += 1) {
      const c = await customer(userId, { createdAt: daysAgo(30 + i) });
      await interaction(userId, c.id, daysAgo(i));
    }

    expect((await activity()).body.data).toHaveLength(10);
    const three = (await activity('?limit=3')).body.data as Item[];
    expect(three.map((i) => i.kind)).toEqual([
      'CONTACT_RECORDED',
      'CONTACT_RECORDED',
      'CONTACT_RECORDED',
    ]);
  });

  it("excludes deleted interactions, customers in the trash and other users' data", async () => {
    const kept = await customer(userId, { firstName: 'Kept', createdAt: daysAgo(3) });
    await interaction(userId, kept.id, daysAgo(1), { summary: 'deleted', deletedAt: new Date() });
    const binned = await customer(userId, {
      firstName: 'Binned',
      createdAt: daysAgo(1),
      deletedAt: new Date(),
    });
    await interaction(userId, binned.id, daysAgo(1), { summary: 'with binned customer' });
    const other = await createAuthedUser();
    const theirs = await customer(other.user.id, { firstName: 'Theirs', createdAt: daysAgo(1) });
    await interaction(other.user.id, theirs.id, daysAgo(1), { summary: 'theirs' });

    expect(describeItems((await activity()).body.data)).toEqual(['CUSTOMER_ADDED:Kept']);
  });

  it.each(['?limit=0', '?limit=51'])('rejects %s', async (query) => {
    expect((await activity(query)).status).toBe(400);
  });
});
