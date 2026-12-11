import { Prisma } from '../../src/generated/prisma/client.js';
import { prisma } from '../../src/lib/prisma.js';

const tables = Object.values(Prisma.ModelName)
  .map((model) => `"${model}"`)
  .join(', ');

/** Empties every table. Call in `beforeEach` so each test starts from a clean slate. */
export async function resetDatabase(): Promise<void> {
  await prisma.$executeRawUnsafe(`TRUNCATE TABLE ${tables} CASCADE`);
}

let sequence = 0;

/** Creates a user with a unique email. The password hash is a placeholder, not a real hash. */
export function createTestUser(overrides: Partial<Prisma.UserCreateInput> = {}) {
  sequence += 1;
  return prisma.user.create({
    data: {
      name: `Test User ${sequence}`,
      businessName: 'Test Business',
      email: `user${sequence}@example.com`,
      passwordHash: 'not-a-real-hash',
      ...overrides,
    },
  });
}

export function createTestCustomer(
  userId: string,
  overrides: Partial<Prisma.CustomerUncheckedCreateInput> = {},
) {
  return prisma.customer.create({
    data: { userId, firstName: 'Jane', lastName: 'Doe', ...overrides },
  });
}

export { prisma };

export function createTestContactHistory(
  userId: string,
  customerId: string,
  overrides: Partial<Prisma.ContactHistoryUncheckedCreateInput> = {},
) {
  return prisma.contactHistory.create({
    data: {
      userId,
      customerId,
      type: 'CALL',
      summary: 'Test call',
      contactDate: new Date(),
      ...overrides,
    },
  });
}

export function createTestNote(
  userId: string,
  customerId: string,
  overrides: Partial<Prisma.NoteUncheckedCreateInput> = {},
) {
  const now = new Date();
  return prisma.note.create({
    data: {
      userId,
      customerId,
      content: 'Test note',
      createdAt: now,
      updatedAt: now,
      ...overrides,
    },
  });
}

export function createTestReminder(
  userId: string,
  customerId: string,
  overrides: Partial<Prisma.ReminderUncheckedCreateInput> = {},
) {
  return prisma.reminder.create({
    data: { userId, customerId, title: 'Follow up', dueDate: new Date(), ...overrides },
  });
}
