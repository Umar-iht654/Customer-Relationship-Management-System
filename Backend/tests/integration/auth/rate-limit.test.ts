import type { Express } from 'express';
import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../../src/app.js';
import { resetDatabase } from '../../helpers/db.js';
import { DEFAULT_PASSWORD, newUserInput, registerUser } from '../../helpers/auth.js';

let app: Express;

beforeEach(async () => {
  await resetDatabase();
  app = createApp(); // fresh counters for every test
});

const attemptLogin = (email: string, password: string) =>
  request(app).post('/api/v1/auth/login').send({ email, password });

describe('login rate limiting', () => {
  it('locks an account for 15 minutes after 10 failed attempts, even with the right password', async () => {
    const { email } = await registerUser(app);

    for (let i = 0; i < 10; i += 1) {
      expect((await attemptLogin(email, 'wrong password guess')).status).toBe(401);
    }
    const blocked = await attemptLogin(email, DEFAULT_PASSWORD);

    expect(blocked.status).toBe(429);
    expect(blocked.body.error).toMatchObject({
      code: 'RATE_LIMITED',
      message: 'Too many failed login attempts for this account, please try again later',
    });
    expect(blocked.headers['retry-after']).toBeDefined();
  });

  it('counts attempts per account regardless of email case', async () => {
    const { email } = await registerUser(app);

    for (let i = 0; i < 10; i += 1) {
      const variant = i % 2 === 0 ? email.toUpperCase() : ` ${email} `;
      await attemptLogin(variant, 'wrong password guess');
    }
    expect((await attemptLogin(email, DEFAULT_PASSWORD)).status).toBe(429);
  });

  it("doesn't lock out a different account", async () => {
    const victim = await registerUser(app);
    const other = await registerUser(app);

    for (let i = 0; i < 10; i += 1) await attemptLogin(victim.email, 'wrong password guess');

    expect((await attemptLogin(other.email, DEFAULT_PASSWORD)).status).toBe(200);
  });

  it('limits one IP to 20 failed logins across any accounts', async () => {
    for (let i = 0; i < 20; i += 1) {
      expect((await attemptLogin(`spray-${i}@example.com`, 'Password123!')).status).toBe(401);
    }
    const blocked = await attemptLogin('spray-final@example.com', 'Password123!');

    expect(blocked.status).toBe(429);
    expect(blocked.body.error.message).toBe(
      'Too many failed login attempts, please try again later',
    );
  });

  it("doesn't count successful logins", async () => {
    const { email } = await registerUser(app);

    for (let i = 0; i < 12; i += 1) {
      expect((await attemptLogin(email, DEFAULT_PASSWORD)).status).toBe(200);
    }
  });
});

describe('registration rate limiting', () => {
  it('allows 5 sign-ups per hour from one IP', async () => {
    for (let i = 0; i < 5; i += 1) {
      expect((await request(app).post('/api/v1/auth/register').send(newUserInput())).status).toBe(
        201,
      );
    }
    const blocked = await request(app).post('/api/v1/auth/register').send(newUserInput());

    expect(blocked.status).toBe(429);
    expect(blocked.body.error.code).toBe('RATE_LIMITED');
  });
});

describe('refresh rate limiting', () => {
  it('allows 60 refresh attempts per 15 minutes from one IP', async () => {
    for (let i = 0; i < 60; i += 1) {
      expect((await request(app).post('/api/v1/auth/refresh')).status).toBe(401);
    }
    expect((await request(app).post('/api/v1/auth/refresh')).status).toBe(429);
  });
});
