import { prisma } from '../../lib/prisma.js';

export const healthService = {
  async isDatabaseReachable(): Promise<boolean> {
    try {
      await prisma.$queryRaw`SELECT 1`;
      return true;
    } catch {
      return false;
    }
  },
};
