import type { Prisma } from '../../generated/prisma/client.js';
import { type CursorPosition, encodeCursor } from '../../http/cursor.js';
import { prisma } from '../../lib/prisma.js';

export const noteSelect = {
  id: true,
  customerId: true,
  content: true,
  createdAt: true,
  updatedAt: true,
} satisfies Prisma.NoteSelect;

export type NoteRecord = Prisma.NoteGetPayload<{ select: typeof noteSelect }>;

/**
 * Visible notes: the user's own, not deleted, on a customer that isn't in the trash (a
 * trashed customer's notes come back if it's restored).
 */
const visible = (userId: string): Prisma.NoteWhereInput => ({
  userId,
  deletedAt: null,
  customer: { deletedAt: null },
});

/**
 * Notes strictly older than the cursor, in (createdAt, id) descending order. The redundant
 * `createdAt <=` bound lets Postgres start the index scan at the cursor (see the same
 * pattern in the contact-history repository).
 */
const afterCursor = ({ at, id }: CursorPosition): Prisma.NoteWhereInput => ({
  createdAt: { lte: at },
  OR: [{ createdAt: { lt: at } }, { createdAt: at, id: { lt: id } }],
});

/** Note persistence. Every function is scoped to the owning user. */
export const noteRepository = {
  /** One page of a customer's notes, newest first. */
  async listForCustomer(
    userId: string,
    customerId: string,
    page: { limit: number; cursor?: CursorPosition | undefined },
  ) {
    const conditions: Prisma.NoteWhereInput[] = [visible(userId), { customerId }];
    if (page.cursor) conditions.push(afterCursor(page.cursor));

    // One extra row tells us whether another page exists.
    const rows = await prisma.note.findMany({
      where: { AND: conditions },
      select: noteSelect,
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: page.limit + 1,
    });

    const hasMore = rows.length > page.limit;
    const items = hasMore ? rows.slice(0, page.limit) : rows;
    const last = items.at(-1);
    return {
      items,
      hasMore,
      nextCursor: hasMore && last ? encodeCursor({ at: last.createdAt, id: last.id }) : null,
    };
  },

  findVisible(userId: string, id: string): Promise<NoteRecord | null> {
    return prisma.note.findFirst({ where: { ...visible(userId), id }, select: noteSelect });
  },

  create(userId: string, customerId: string, content: string, now: Date): Promise<NoteRecord> {
    // Both timestamps from one clock reading, so "edited" (updatedAt > createdAt) is exact.
    // (By default createdAt comes from the database and updatedAt from Prisma, which can
    // differ by a few milliseconds.) The composite foreign key (customerId, userId) also
    // guarantees in the database that the customer belongs to this user.
    return prisma.note.create({
      data: { userId, customerId, content, createdAt: now, updatedAt: now },
      select: noteSelect,
    });
  },

  /** Returns false if the note isn't visible to this user. */
  async update(userId: string, id: string, content: string): Promise<boolean> {
    const result = await prisma.note.updateMany({
      where: { ...visible(userId), id },
      data: { content },
    });
    return result.count === 1;
  },

  /** Returns false if there was nothing (visible) to delete. */
  async softDelete(userId: string, id: string, now: Date): Promise<boolean> {
    const result = await prisma.note.updateMany({
      where: { ...visible(userId), id },
      // Prisma's @updatedAt also bumps updatedAt here. Harmless today (deleted notes are
      // never shown, and there's no restore); a future restore must not read it as an edit.
      data: { deletedAt: now },
    });
    return result.count === 1;
  },
};
