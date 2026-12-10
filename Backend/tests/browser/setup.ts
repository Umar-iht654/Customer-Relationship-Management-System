/** Shared settings for the browser tests (config, global setup and specs). */
import { readFileSync } from 'node:fs';
import { parse } from 'dotenv';
import pg from 'pg';

// Ports are fixed because the HTML pages in ./pages hard-code the API URL.
// The harness uses 5199 rather than 5173 so it never clashes with the real Vite dev server.
export const API_PORT = 5055;
export const API = `http://localhost:${API_PORT}/api/v1`;
export const FRONTEND = 'http://localhost:5199';
/** Same site as the API (localhost), different origin: the browser DOES send the cookie. */
export const SAME_SITE_ATTACKER = 'http://localhost:7001';
/** A different site (127.0.0.1 vs localhost): SameSite=Lax keeps the cookie at home. */
export const CROSS_SITE_ATTACKER = 'http://127.0.0.1:7002';

/** Short access-token lifetime so expiry can be observed within a test. */
export const ACCESS_TOKEN_TTL_SECONDS = 60;

/** Same database as the vitest suite (from .env.test). Don't run both at once. */
export const DATABASE_URL =
  process.env.BROWSER_TEST_DATABASE_URL ??
  parse(readFileSync(new URL('../../.env.test', import.meta.url))).DATABASE_URL ??
  '';

if (!new URL(DATABASE_URL).pathname.endsWith('_test')) {
  throw new Error(`Refusing to run browser tests against a non-test database: ${DATABASE_URL}`);
}

/** Runs a query against the test database and returns the first column of the first row. */
export async function dbScalar(sql: string, params: unknown[] = []): Promise<string> {
  const client = new pg.Client({ connectionString: DATABASE_URL });
  await client.connect();
  try {
    const result = await client.query<Record<string, unknown>>(sql, params);
    const first = result.rows[0];
    return first ? String(Object.values(first)[0]) : '';
  } finally {
    await client.end();
  }
}
