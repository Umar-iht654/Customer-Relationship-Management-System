import { describe, expect, it } from 'vitest';
import { parseEnv } from '../../src/config/env.js';

const valid = { DATABASE_URL: 'postgresql://u:p@localhost:5433/db' };

describe('parseEnv', () => {
  it('applies defaults', () => {
    expect(parseEnv(valid)).toMatchObject({
      NODE_ENV: 'development',
      PORT: 5000,
      CORS_ORIGINS: ['http://localhost:5173'],
      LOG_LEVEL: 'info',
      TRUST_PROXY: 0,
    });
  });

  it('splits and trims CORS_ORIGINS', () => {
    const env = parseEnv({ ...valid, CORS_ORIGINS: 'https://a.com, https://b.com ,' });
    expect(env.CORS_ORIGINS).toEqual(['https://a.com', 'https://b.com']);
  });

  it('lists every invalid variable in one error', () => {
    expect(() =>
      parseEnv({ DATABASE_URL: 'mysql://x', PORT: 'abc', CORS_ORIGINS: 'not a url' }),
    ).toThrow(/DATABASE_URL[\s\S]*PORT|PORT[\s\S]*DATABASE_URL/);
  });

  it('requires DATABASE_URL', () => {
    expect(() => parseEnv({})).toThrow(/DATABASE_URL/);
  });
});
