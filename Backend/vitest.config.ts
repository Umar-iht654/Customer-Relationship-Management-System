import { readFileSync } from 'node:fs';
import { parse } from 'dotenv';
import { defineConfig } from 'vitest/config';

// Tests always run against the dedicated test database from .env.test.
// Values already set in the environment (e.g. by CI) take precedence.
const fileEnv = parse(readFileSync(new URL('./.env.test', import.meta.url)));
const testEnv = { ...fileEnv, ...pickDefined(process.env, Object.keys(fileEnv)) };

function pickDefined(source: NodeJS.ProcessEnv, keys: string[]): Record<string, string> {
  const ciOverrides = process.env.CI ? keys : [];
  return Object.fromEntries(
    ciOverrides.flatMap((key) => (source[key] === undefined ? [] : [[key, source[key]]])),
  );
}

export default defineConfig({
  test: {
    env: testEnv,
    globalSetup: ['tests/globalSetup.ts'],
    include: ['tests/**/*.test.ts'],
    // Integration tests share one database, so test files run one at a time.
    fileParallelism: false,
    restoreMocks: true,
    coverage: {
      provider: 'v8',
      include: ['src/**/*.ts'],
      exclude: ['src/generated/**', 'src/server.ts'],
      reporter: ['text', 'html', 'lcov'],
    },
  },
});
