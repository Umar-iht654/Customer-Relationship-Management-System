import { execSync } from 'node:child_process';
import type { TestProject } from 'vitest/node';

/** Runs once before the whole suite: bring the test database up to the latest migration. */
export default function setup(project: TestProject) {
  const databaseUrl = project.config.env.DATABASE_URL;
  if (!databaseUrl || !new URL(databaseUrl).pathname.endsWith('_test')) {
    throw new Error(`Refusing to run tests against a non-test database: ${databaseUrl}`);
  }

  execSync('npx prisma migrate deploy', {
    env: { ...process.env, DATABASE_URL: databaseUrl },
    stdio: 'pipe',
  });
}
