/**
 * Guards the database-level rules that back up the API: ownership integrity,
 * email normalisation, cascades and soft-delete behaviour.
 */
import { beforeEach, describe, expect, it } from 'vitest';
import { ContactType } from '../../src/generated/prisma/client.js';
import { createTestCustomer, createTestUser, prisma, resetDatabase } from '../helpers/db.js';

beforeEach(resetDatabase);

describe('ownership integrity (composite foreign keys)', () => {
  it("rejects contact history that points at another user's customer", async () => {
    const alice = await createTestUser();
    const bob = await createTestUser();
    const bobsCustomer = await createTestCustomer(bob.id);

    await expect(
      prisma.contactHistory.create({
        data: {
          userId: alice.id,
          customerId: bobsCustomer.id,
          type: ContactType.CALL,
          summary: 'Should never be stored',
          contactDate: new Date(),
        },
      }),
    ).rejects.toMatchObject({ code: 'P2003' });
  });

  it.each(['note', 'reminder'] as const)(
    "rejects a %s that points at another user's customer",
    async (model) => {
      const alice = await createTestUser();
      const bob = await createTestUser();
      const bobsCustomer = await createTestCustomer(bob.id);
      const owner = { userId: alice.id, customerId: bobsCustomer.id };

      const attempt =
        model === 'note'
          ? prisma.note.create({ data: { ...owner, content: 'x' } })
          : prisma.reminder.create({ data: { ...owner, title: 'x', dueDate: new Date() } });

      await expect(attempt).rejects.toMatchObject({ code: 'P2003' });
    },
  );

  it("accepts child rows that match their customer's owner", async () => {
    const alice = await createTestUser();
    const customer = await createTestCustomer(alice.id);

    const entry = await prisma.contactHistory.create({
      data: {
        userId: alice.id,
        customerId: customer.id,
        type: ContactType.EMAIL,
        summary: 'Intro email',
        contactDate: new Date(),
      },
    });

    expect(entry.customerId).toBe(customer.id);
  });
});

describe('email normalisation', () => {
  it('rejects a mixed-case user email at the database level', async () => {
    await expect(createTestUser({ email: 'Mixed@Example.com' })).rejects.toThrow(
      /User_email_lowercase_chk/,
    );
  });

  it('rejects a mixed-case customer email but allows null', async () => {
    const user = await createTestUser();

    await expect(createTestCustomer(user.id, { email: 'Jane@Example.com' })).rejects.toThrow(
      /Customer_email_lowercase_chk/,
    );
    await expect(createTestCustomer(user.id, { email: null })).resolves.toBeDefined();
  });

  it('allows duplicate customer emails for the same user', async () => {
    const user = await createTestUser();

    await createTestCustomer(user.id, { email: 'shared@example.com' });
    await expect(
      createTestCustomer(user.id, { email: 'shared@example.com' }),
    ).resolves.toBeDefined();
  });
});

describe('identifiers', () => {
  it('generates time-ordered UUIDv7 ids', async () => {
    const user = await createTestUser();
    const first = await createTestCustomer(user.id);
    const second = await createTestCustomer(user.id);

    expect(first.id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-/);
    expect(first.id < second.id).toBe(true);
  });
});

describe('deletion', () => {
  it('soft delete keeps the customer and its history in the database', async () => {
    const user = await createTestUser();
    const customer = await createTestCustomer(user.id);
    await prisma.note.create({
      data: { userId: user.id, customerId: customer.id, content: 'Keep me' },
    });

    await prisma.customer.update({ where: { id: customer.id }, data: { deletedAt: new Date() } });

    const active = await prisma.customer.count({ where: { userId: user.id, deletedAt: null } });
    expect(active).toBe(0);
    expect(await prisma.note.count({ where: { customerId: customer.id } })).toBe(1);
  });

  it('deleting a user hard-deletes everything they own', async () => {
    const user = await createTestUser();
    const customer = await createTestCustomer(user.id);
    await prisma.reminder.create({
      data: { userId: user.id, customerId: customer.id, title: 'Call', dueDate: new Date() },
    });

    await prisma.user.delete({ where: { id: user.id } });

    expect(await prisma.customer.count()).toBe(0);
    expect(await prisma.reminder.count()).toBe(0);
  });
});
