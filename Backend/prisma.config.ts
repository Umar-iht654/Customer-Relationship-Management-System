import { config } from 'dotenv';
import { defineConfig } from 'prisma/config';

// Never overrides variables that are already set (e.g. by the test runner or CI).
config({ quiet: true });

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: {
    path: 'prisma/migrations',
    seed: 'tsx prisma/seed.ts',
  },
  datasource: {
    // Read directly (not via `env()`) so `prisma generate` still works where no
    // database is configured, e.g. `npm ci` in CI before the DB env is set.
    url: process.env.DATABASE_URL ?? '',
  },
});
