import { PrismaPg } from '@prisma/adapter-pg';
import { env } from '../config/env.js';
import { PrismaClient } from '../generated/prisma/client.js';

// Prisma 7 talks to Postgres through a driver adapter (node-postgres here).
const adapter = new PrismaPg({ connectionString: env.DATABASE_URL });

/**
 * Single shared Prisma client for the process.
 *
 * Only repositories should import this. Keeping database access in one layer is
 * what lets every query be scoped to its owner (`userId`) in one place.
 */
export const prisma = new PrismaClient({
  adapter,
  log: env.NODE_ENV === 'development' ? ['warn', 'error'] : ['error'],
});
