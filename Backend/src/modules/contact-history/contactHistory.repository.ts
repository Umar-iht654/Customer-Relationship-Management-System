import type { ContactType, Prisma } from '../../generated/prisma/client.js';
import { type CursorPosition, encodeCursor } from '../../http/cursor.js';
import { prisma } from '../../lib/prisma.js';

export const contactHistorySelect = {
  id: true,
  customerId: true,
  type: true,
  summary: true,
  outcome: true,
  contactDate: true,
  createdAt: true,
  updatedAt: true,
  customer: { select: { id: true, firstName: true, lastName: true, company: true } },
} satisfies Prisma.ContactHistorySelect;

export type ContactHistoryRecord = Prisma.ContactHistoryGetPayload<{
  select: typeof contactHistorySelect;
}>;

export interface TimelineFilters {
  customerId?: string | undefined;
  types?: ContactType[] | undefined;
  from?: Date | undefined;
  to?: Date | undefined;
}

export interface TimelinePage {
  order: 'asc' | 'desc';
  limit: number;
  cursor?: CursorPosition | undefined;
}

export interface ContactHistoryWriteData {
  type: ContactType;
  summary: string;
  outcome: string | null;
  contactDate: Date;
}

/**
 * Visible entries: the user's own, not deleted, and belonging to a customer that
 * isn't in the trash (a deleted customer's history reappears if it's restored).
 */
const visible = (userId: string): Prisma.ContactHistoryWhereInput => ({
  userId,
  deletedAt: null,
  customer: { deletedAt: null },
});

/**
 * Rows strictly after the cursor position in (contactDate, id) order.
 *
 * The OR expresses the exact position, but Postgres can't start an index scan from an
 * OR. The redundant `contactDate <=` (or `>=`) bound can: it lets the scan begin at the
 * cursor instead of reading and discarding every earlier row. Measured on a 100k-entry
 * feed: 50,000 rows deep took 16 ms without it and 0.5 ms with it.
 */
function afterCursor(
  { at, id }: CursorPosition,
  order: 'asc' | 'desc',
): Prisma.ContactHistoryWhereInput {
  const [beyond, bound] = order === 'desc' ? (['lt', 'lte'] as const) : (['gt', 'gte'] as const);
  return {
    contactDate: { [bound]: at },
    OR: [{ contactDate: { [beyond]: at } }, { contactDate: at, id: { [beyond]: id } }],
  };
}

/** Contact history persistence. Every function is scoped to the owning user. */
export const contactHistoryRepository = {
  async list(userId: string, filters: TimelineFilters, page: TimelinePage) {
    const conditions: Prisma.ContactHistoryWhereInput[] = [visible(userId)];
    if (filters.customerId) conditions.push({ customerId: filters.customerId });
    if (filters.types) conditions.push({ type: { in: filters.types } });
    if (filters.from) conditions.push({ contactDate: { gte: filters.from } });
    if (filters.to) conditions.push({ contactDate: { lt: filters.to } });
    if (page.cursor) conditions.push(afterCursor(page.cursor, page.order));

    // Fetch one extra row to learn whether another page exists.
    const rows = await prisma.contactHistory.findMany({
      where: { AND: conditions },
      select: contactHistorySelect,
      orderBy: [{ contactDate: page.order }, { id: page.order }],
      take: page.limit + 1,
    });

    const hasMore = rows.length > page.limit;
    const items = hasMore ? rows.slice(0, page.limit) : rows;
    const last = items.at(-1);
    return {
      items,
      hasMore,
      nextCursor: hasMore && last ? encodeCursor({ at: last.contactDate, id: last.id }) : null,
    };
  },

  findVisible(userId: string, id: string): Promise<ContactHistoryRecord | null> {
    return prisma.contactHistory.findFirst({
      where: { ...visible(userId), id },
      select: contactHistorySelect,
    });
  },

  create(
    userId: string,
    customerId: string,
    data: ContactHistoryWriteData,
  ): Promise<ContactHistoryRecord> {
    // The composite foreign key (customerId, userId) also guarantees in the database
    // that the customer belongs to this user.
    return prisma.contactHistory.create({
      data: { ...data, userId, customerId },
      select: contactHistorySelect,
    });
  },

  /** Returns false if the entry isn't visible to this user. */
  async update(
    userId: string,
    id: string,
    data: Partial<ContactHistoryWriteData>,
  ): Promise<boolean> {
    const result = await prisma.contactHistory.updateMany({
      where: { ...visible(userId), id },
      data,
    });
    return result.count === 1;
  },

  /** Returns false if there was nothing (visible) to delete. */
  async softDelete(userId: string, id: string, now: Date): Promise<boolean> {
    const result = await prisma.contactHistory.updateMany({
      where: { ...visible(userId), id },
      data: { deletedAt: now },
    });
    return result.count === 1;
  },
};
