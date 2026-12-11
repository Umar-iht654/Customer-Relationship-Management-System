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

  /** The fields a user can change about themselves (not email or password). */
  updateProfile(
    id: string,
    data: { name?: string; businessName?: string; timezone?: string },
  ): Promise<PublicUser> {
    return prisma.user.update({ where: { id }, data, select: publicUserSelect });
  },

  /** For changing the password: the stored hash, to check the current password against. */
  async findPasswordHash(id: string): Promise<string | null> {
    const user = await prisma.user.findUnique({ where: { id }, select: { passwordHash: true } });
    return user?.passwordHash ?? null;
  },

  /**
   * Sets a new password hash and revokes every other session of the user, in one
   * transaction: either both happen or neither (never a changed password with the old
   * sessions still alive). Returns how many sessions were revoked.
   */
  async replacePasswordAndRevokeOtherSessions(
    id: string,
    passwordHash: string,
    keepSessionId: string,
    now: Date,
  ): Promise<number> {
    const [, revoked] = await prisma.$transaction([
      prisma.user.update({ where: { id }, data: { passwordHash }, select: { id: true } }),
      prisma.session.updateMany({
        where: { userId: id, revokedAt: null, id: { not: keepSessionId } },
        data: { revokedAt: now, revokedReason: 'PASSWORD_CHANGED' },
      }),
    ]);
    return revoked.count;
  },

  async updatePasswordHash(id: string, passwordHash: string): Promise<void> {
    await prisma.user.update({ where: { id }, data: { passwordHash } });
  },
};
