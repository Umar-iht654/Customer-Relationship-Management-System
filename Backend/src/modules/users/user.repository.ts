import type { Prisma } from '../../generated/prisma/client.js';
import { prisma } from '../../lib/prisma.js';

/** The fields of a user that may leave the API. Never includes the password hash. */
export const publicUserSelect = {
  id: true,
  name: true,
  businessName: true,
  email: true,
  timezone: true,
  createdAt: true,
} satisfies Prisma.UserSelect;

export type PublicUser = Prisma.UserGetPayload<{ select: typeof publicUserSelect }>;

export const userRepository = {
  create(data: Prisma.UserCreateInput): Promise<PublicUser> {
    return prisma.user.create({ data, select: publicUserSelect });
  },

  findById(id: string): Promise<PublicUser | null> {
    return prisma.user.findUnique({ where: { id }, select: publicUserSelect });
  },

  /** For login only: the one place the password hash is read. */
  findByEmailWithPasswordHash(email: string) {
    return prisma.user.findUnique({
      where: { email },
      select: { ...publicUserSelect, passwordHash: true },
    });
  },

  async updatePasswordHash(id: string, passwordHash: string): Promise<void> {
    await prisma.user.update({ where: { id }, data: { passwordHash } });
  },
};
