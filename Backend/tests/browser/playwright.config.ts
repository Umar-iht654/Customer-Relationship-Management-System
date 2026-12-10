import { fileURLToPath } from 'node:url';
import { defineConfig, devices } from '@playwright/test';
import {
  ACCESS_TOKEN_TTL_SECONDS,
  API,
  API_PORT,
  CROSS_SITE_ATTACKER,
  DATABASE_URL,
  FRONTEND,
  SAME_SITE_ATTACKER,
} from './setup.js';

const backendRoot = fileURLToPath(new URL('../..', import.meta.url));

/** `tsx static-server.ts <host> <port> <page>` for one origin. */
function staticSite(origin: string, page: string) {
  const { hostname, port } = new URL(origin);
  return {
    command: `npx tsx tests/browser/static-server.ts ${hostname} ${port} ${page}`,
    cwd: backendRoot,
    url: `${origin}/health`,
    reuseExistingServer: false,
  };
}

export default defineConfig({
  testDir: '.',
  testMatch: '*.spec.ts',
  outputDir: `${backendRoot}/test-results/browser`,
  globalSetup: './global-setup.ts',
  // One API instance with shared rate-limit counters and database: run serially.
  workers: 1,
  fullyParallel: false,
  timeout: 120_000,
  reporter: process.env.CI ? [['list'], ['github']] : [['list']],
  use: { trace: 'retain-on-failure' },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
    { name: 'firefox', use: { ...devices['Desktop Firefox'] } },
    { name: 'webkit', use: { ...devices['Desktop Safari'] } },
  ],
  webServer: [
    {
      // The real API, started fresh for each run against the test database.
      command: 'npx tsx src/server.ts',
      cwd: backendRoot,
      url: `${API}/health`,
      reuseExistingServer: false,
      env: {
        NODE_ENV: 'test',
        PORT: String(API_PORT),
        DATABASE_URL,
        CORS_ORIGINS: FRONTEND,
        LOG_LEVEL: 'warn',
        JWT_ACCESS_SECRET: 'browser-test-secret-not-used-anywhere-else-123456',
        ACCESS_TOKEN_TTL_SECONDS: String(ACCESS_TOKEN_TTL_SECONDS),
        COOKIE_SAME_SITE: 'lax',
      },
    },
    staticSite(FRONTEND, 'harness.html'),
    staticSite(SAME_SITE_ATTACKER, 'attacker.html'),
    staticSite(CROSS_SITE_ATTACKER, 'attacker.html'),
  ],
});
