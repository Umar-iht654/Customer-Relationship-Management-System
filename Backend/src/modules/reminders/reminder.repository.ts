import type { Prisma } from '../../generated/prisma/client.js';
import { type CursorPosition, encodeCursor } from '../../http/cursor.js';
import { prisma } from '../../lib/prisma.js';

export const reminderSelect = {
  id: true,
  customerId: true,
  title: true,
  dueDate: true,
  completed: true,
  createdAt: true,
  updatedAt: true,
  customer: { select: { id: true, firstName: true, lastName: true, company: true } },
} satisfies Prisma.ReminderSelect;

export type ReminderRecord = Prisma.ReminderGetPayload<{ select: typeof reminderSelect }>;

export interface ReminderFilters {
  customerId?: string | undefined;
  completed?: boolean | undefined;
  /** Due at or after. */
  dueFrom?: Date | undefined;
  /** Due before. */
  dueBefore?: Date | undefined;
}

export interface ReminderWriteData {
  title: string;
  dueDate: Date;
  completed: boolean;
}

/**
 * Visible reminders: the user's own, not deleted, on a customer that isn't in the trash
 * (a trashed customer's reminders come back if it's restored).
 */
const visible = (userId: string): Prisma.ReminderWhereInput => ({
  userId,
  deletedAt: null,
  customer: { deletedAt: null },
});

function where(userId: string, filters: ReminderFilters): Prisma.ReminderWhereInput[] {
  const conditions: Prisma.ReminderWhereInput[] = [visible(userId)];
  if (filters.customerId) conditions.push({ customerId: filters.customerId });
  if (filters.completed !== undefined) conditions.push({ completed: filters.completed });
  if (filters.dueFrom) conditions.push({ dueDate: { gte: filters.dueFrom } });
  if (filters.dueBefore) conditions.push({ dueDate: { lt: filters.dueBefore } });
  return conditions;
}

/**
 * Rows strictly after the cursor in (dueDate, id) order. The redundant bound lets Postgres
 * start the index scan at the cursor (see the contact-history repository).
 */
function afterCursor({ at, id }: CursorPosition, order: 'asc' | 'desc'): Prisma.ReminderWhereInput {
  const [beyond, bound] = order === 'desc' ? (['lt', 'lte'] as const) : (['gt', 'gte'] as const);
  return {
    dueDate: { [bound]: at },
    OR: [{ dueDate: { [beyond]: at } }, { dueDate: at, id: { [beyond]: id } }],
  };
}

/** Reminder persistence. Every function is scoped to the owning user. */
export const reminderRepository = {
  /** The end of today (the next local midnight) in an IANA time zone, computed by Postgres. */
  async endOfToday(timezone: string, now: Date): Promise<Date> {
    const [row] = await prisma.$queryRaw<{ end: Date }[]>`
      SELECT ((date_trunc('day', ${now}::timestamptz AT TIME ZONE ${timezone}) + interval '1 day')
        AT TIME ZONE ${timezone}) AS "end"`;
    if (!row) throw new Error('Could not resolve the end of today');
    return row.end;
  },

  async list(
    userId: string,
    filters: ReminderFilters,
    page: { order: 'asc' | 'desc'; limit: number; cursor?: CursorPosition | undefined },
  ) {
    const conditions = where(userId, filters);
    if (page.cursor) conditions.push(afterCursor(page.cursor, page.order));

    // One extra row tells us whether another page exists.
    const rows = await prisma.reminder.findMany({
      where: { AND: conditions },
      select: reminderSelect,
      orderBy: [{ dueDate: page.order }, { id: page.order }],
      take: page.limit + 1,
    });

    const hasMore = rows.length > page.limit;
    const items = hasMore ? rows.slice(0, page.limit) : rows;
    const last = items.at(-1);
    return {
      items,
      hasMore,
      nextCursor: hasMore && last ? encodeCursor({ at: last.dueDate, id: last.id }) : null,
    };
  },

  count(userId: string, filters: ReminderFilters): Promise<number> {
    return prisma.reminder.count({ where: { AND: where(userId, filters) } });
  },

  findVisible(userId: string, id: string): Promise<ReminderRecord | null> {
    return prisma.reminder.findFirst({
      where: { ...visible(userId), id },
      select: reminderSelect,
    });
  },

  create(
    userId: string,
    customerId: string,
    data: Omit<ReminderWriteData, 'completed'>,
  ): Promise<ReminderRecord> {
    // The composite foreign key (customerId, userId) also guarantees in the database that
    // the customer belongs to this user.
    return prisma.reminder.create({
      data: { ...data, userId, customerId },
      select: reminderSelect,
    });
  },

  /** Returns false if the reminder isn't visible to this user. */
  async update(userId: string, id: string, data: Partial<ReminderWriteData>): Promise<boolean> {
    const result = await prisma.reminder.updateMany({ where: { ...visible(userId), id }, data });
    return result.count === 1;
  },

  /** Returns false if there was nothing (visible) to delete. */
  async softDelete(userId: string, id: string, now: Date): Promise<boolean> {
    const result = await prisma.reminder.updateMany({
      where: { ...visible(userId), id },
      data: { deletedAt: now },
    });
    return result.count === 1;
  },
};
