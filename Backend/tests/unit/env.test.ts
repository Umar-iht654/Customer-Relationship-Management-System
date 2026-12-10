import { describe, expect, it } from 'vitest';
import { parseEnv } from '../../src/config/env.js';

const valid = {
  DATABASE_URL: 'postgresql://u:p@localhost:5433/db',
  JWT_ACCESS_SECRET: 'a-sufficiently-long-random-secret-0123456789',
};

describe('parseEnv', () => {
  it('applies defaults', () => {
    expect(parseEnv(valid)).toMatchObject({
      NODE_ENV: 'development',
      PORT: 5000,
      CORS_ORIGINS: ['http://localhost:5173'],
      LOG_LEVEL: 'info',
      TRUST_PROXY: 0,
      ACCESS_TOKEN_TTL_SECONDS: 900,
      REFRESH_TOKEN_TTL_DAYS: 7,
      SESSION_MAX_AGE_DAYS: 30,
      COOKIE_SECURE: false,
      COOKIE_SAME_SITE: 'lax',
    });
  });

  it('splits and trims CORS_ORIGINS', () => {
    const env = parseEnv({ ...valid, CORS_ORIGINS: 'https://a.com, https://b.com ,' });
    expect(env.CORS_ORIGINS).toEqual(['https://a.com', 'https://b.com']);
  });

  it('lists every invalid variable in one error', () => {
    expect(() =>
      parseEnv({ ...valid, DATABASE_URL: 'mysql://x', PORT: 'abc', CORS_ORIGINS: 'not a url' }),
    ).toThrow(/DATABASE_URL[\s\S]*PORT|PORT[\s\S]*DATABASE_URL/);
  });

  it('requires DATABASE_URL and JWT_ACCESS_SECRET', () => {
    expect(() => parseEnv({})).toThrow(/DATABASE_URL[\s\S]*JWT_ACCESS_SECRET/);
  });

  it('rejects a short JWT secret', () => {
    expect(() => parseEnv({ ...valid, JWT_ACCESS_SECRET: 'too-short' })).toThrow(
      /JWT_ACCESS_SECRET/,
    );
  });

  it('rejects an idle timeout longer than the absolute session lifetime', () => {
    expect(() =>
      parseEnv({ ...valid, REFRESH_TOKEN_TTL_DAYS: '14', SESSION_MAX_AGE_DAYS: '7' }),
    ).toThrow(/REFRESH_TOKEN_TTL_DAYS/);
  });

  it('requires secure cookies with SameSite=None', () => {
    expect(() => parseEnv({ ...valid, COOKIE_SAME_SITE: 'none' })).toThrow(/COOKIE_SECURE/);
    expect(
      parseEnv({ ...valid, COOKIE_SAME_SITE: 'none', COOKIE_SECURE: 'true' }).COOKIE_SECURE,
    ).toBe(true);
  });

  it('normalises CORS origins and rejects entries with a path', () => {
    expect(parseEnv({ ...valid, CORS_ORIGINS: 'https://app.example.com/' }).CORS_ORIGINS).toEqual([
      'https://app.example.com',
    ]);
    expect(() => parseEnv({ ...valid, CORS_ORIGINS: 'https://app.example.com/login' })).toThrow(
      /CORS_ORIGINS/,
    );
  });

  describe('in production', () => {
    const production = { ...valid, NODE_ENV: 'production' };

    it('defaults to secure cookies', () => {
      expect(parseEnv(production).COOKIE_SECURE).toBe(true);
    });

    it('refuses insecure cookies', () => {
      expect(() => parseEnv({ ...production, COOKIE_SECURE: 'false' })).toThrow(/COOKIE_SECURE/);
    });

    it('refuses the placeholder secret from .env.example', () => {
      expect(() =>
        parseEnv({
          ...production,
          JWT_ACCESS_SECRET: 'change-me-generate-with-npm-run-secret-000000',
        }),
      ).toThrow(/placeholder/);
    });
  });
});
