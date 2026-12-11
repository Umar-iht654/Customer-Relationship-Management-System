import type { Express } from 'express';
import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../../src/app.js';
import { prisma, resetDatabase } from '../../helpers/db.js';
import {
  DEFAULT_PASSWORD,
  getMe,
  login,
  type LoggedIn,
  refresh,
  registerUser,
} from '../../helpers/auth.js';

const NEW_PASSWORD = 'a much longer new passphrase';

let app: Express;

beforeEach(async () => {
  await resetDatabase();
  app = createApp();
});

const bearer = (session: LoggedIn) => ({ Authorization: `Bearer ${session.accessToken}` });
const updateProfile = (session: LoggedIn, body: object) =>
  request(app).patch('/api/v1/auth/me').set(bearer(session)).send(body);
const changePassword = (session: LoggedIn, body: object) =>
  request(app).post('/api/v1/auth/password').set(bearer(session)).send(body);

describe('authentication', () => {
  it.each([
    ['patch', '/api/v1/auth/me'],
    ['post', '/api/v1/auth/password'],
  ] as const)('%s %s requires a logged-in user', async (method, path) => {
    expect((await request(app)[method](path).send({})).status).toBe(401);
  });
});

describe('PATCH /auth/me', () => {
  it('updates the name, business name and time zone', async () => {
    const me = await registerUser(app, { timezone: 'UTC' });

    const res = await updateProfile(me, {
      name: '  Grace Hopper ',
      businessName: 'Navy Labs',
      timezone: 'europe/paris',
    });

    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({
      id: me.userId,
      name: 'Grace Hopper',
      businessName: 'Navy Labs',
      // Stored as the canonical IANA name, whatever the case typed.
      timezone: 'Europe/Paris',
      email: me.email,
    });
    expect((await getMe(app, me.accessToken)).body.data).toMatchObject({
      name: 'Grace Hopper',
      timezone: 'Europe/Paris',
    });
  });

  it('changes only the fields sent', async () => {
    const me = await registerUser(app, { name: 'Ada', businessName: 'Engines', timezone: 'UTC' });
    const res = await updateProfile(me, { businessName: 'Analytical Engines' });
    expect(res.body.data).toMatchObject({
      name: 'Ada',
      businessName: 'Analytical Engines',
      timezone: 'UTC',
    });
  });

  it('rejects an empty update, blank or over-long names, and unknown or offset time zones', async () => {
    const me = await registerUser(app);
    for (const body of [
      {},
      { name: '   ' },
      { name: 'x'.repeat(101) },
      { businessName: 'x'.repeat(151) },
      { timezone: 'Mars/Olympus_Mons' },
      // Fixed offsets are refused: Postgres reads them with the sign reversed.
      { timezone: '+05:00' },
    ]) {
      expect((await updateProfile(me, body)).status, JSON.stringify(body)).toBe(400);
    }
  });

  it("can't change the email or password this way, or anyone else's account", async () => {
    const me = await registerUser(app);
    const other = await registerUser(app, { name: 'Someone else' });

    const res = await updateProfile(me, {
      name: 'Renamed',
      email: 'hijack@example.com',
      password: 'a new password nobody checked',
      id: other.userId,
    });

    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({ id: me.userId, email: me.email, name: 'Renamed' });
    expect((await getMe(app, other.accessToken)).body.data.name).toBe('Someone else');
    await login(app, me.email, DEFAULT_PASSWORD); // password unchanged
  });
});

describe('POST /auth/password', () => {
  it('changes the password: the new one logs in, the old one no longer does', async () => {
    const me = await registerUser(app);

    const res = await changePassword(me, {
      currentPassword: DEFAULT_PASSWORD,
      newPassword: NEW_PASSWORD,
    });

    expect(res.status).toBe(200);
    expect(res.body.data).toEqual({ otherSessionsSignedOut: 0 });
    await login(app, me.email, NEW_PASSWORD);
    const old = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: me.email, password: DEFAULT_PASSWORD });
    expect(old.status).toBe(401);
    // Stored as a fresh argon2id hash, never the password itself.
    const stored = await prisma.user.findUniqueOrThrow({ where: { id: me.userId } });
    expect(stored.passwordHash).toMatch(/^\$argon2id\$/);
    expect(stored.passwordHash).not.toContain(NEW_PASSWORD);
  });

  it('signs out every other session, keeping this one signed in', async () => {
    const here = await registerUser(app);
    const laptop = await login(app, here.email);
    const phone = await login(app, here.email);

    const res = await changePassword(here, {
      currentPassword: DEFAULT_PASSWORD,
      newPassword: NEW_PASSWORD,
    });

    expect(res.body.data).toEqual({ otherSessionsSignedOut: 2 });
    // This session carries on: its access token and its refresh token both still work.
    expect((await getMe(app, here.accessToken)).status).toBe(200);
    expect((await refresh(app, here.refreshToken)).status).toBe(200);
    // The others are cut off at once, access and refresh alike.
    for (const session of [laptop, phone]) {
      expect((await getMe(app, session.accessToken)).status).toBe(401);
      expect((await refresh(app, session.refreshToken)).status).toBe(401);
    }
    const revoked = await prisma.session.findMany({
      where: { userId: here.userId, revokedAt: { not: null } },
    });
    expect(revoked.map((s) => s.revokedReason)).toEqual(['PASSWORD_CHANGED', 'PASSWORD_CHANGED']);
  });

  it('rejects a wrong current password as a field error (not a 401), changing nothing', async () => {
    const me = await registerUser(app);
    const other = await login(app, me.email);

    const res = await changePassword(me, {
      currentPassword: 'not my password at all',
      newPassword: NEW_PASSWORD,
    });

    expect(res.status).toBe(400);
    expect(res.body.error).toMatchObject({
      code: 'VALIDATION_ERROR',
      message: 'Your current password is incorrect',
      details: [{ path: 'body.currentPassword', message: 'is incorrect' }],
    });
    await login(app, me.email, DEFAULT_PASSWORD);
    expect((await getMe(app, other.accessToken)).status).toBe(200); // nobody signed out
  });

  it('applies the password policy to the new password, and requires it to change', async () => {
    const me = await registerUser(app);
    const paths = async (body: object): Promise<string[]> => {
      const res = await changePassword(me, body);
      expect(res.status).toBe(400);
      return (res.body.error.details as { path: string }[]).map((d) => d.path);
    };

    expect(await paths({ currentPassword: DEFAULT_PASSWORD, newPassword: 'too short' })).toContain(
      'body.newPassword',
    );
    expect(
      await paths({ currentPassword: DEFAULT_PASSWORD, newPassword: 'x'.repeat(129) }),
    ).toContain('body.newPassword');
    expect(
      await paths({ currentPassword: DEFAULT_PASSWORD, newPassword: DEFAULT_PASSWORD }),
    ).toContain('body.newPassword');
    expect(await paths({ newPassword: NEW_PASSWORD })).toContain('body.currentPassword');
    await login(app, me.email, DEFAULT_PASSWORD); // still the old password
  });

  it("doesn't count policy mistakes (e.g. a too-short new password) as password guesses", async () => {
    const me = await registerUser(app);
    for (let i = 0; i < 6; i += 1) {
      const res = await changePassword(me, {
        currentPassword: DEFAULT_PASSWORD,
        newPassword: 'short',
      });
      expect(res.status).toBe(400);
    }
    const ok = await changePassword(me, {
      currentPassword: DEFAULT_PASSWORD,
      newPassword: NEW_PASSWORD,
    });
    expect(ok.status).toBe(200);
  });

  it('limits wrong current-password attempts per account, without counting successes', async () => {
    const me = await registerUser(app);
    const wrong = () =>
      changePassword(me, { currentPassword: 'wrong wrong wrong', newPassword: NEW_PASSWORD });

    for (let i = 0; i < 5; i += 1) expect((await wrong()).status).toBe(400);
    const limited = await wrong();
    expect(limited.status).toBe(429);
    expect(limited.body.error.code).toBe('RATE_LIMITED');
    // Even the right password waits now: guesses can't be confirmed while limited.
    expect(
      (await changePassword(me, { currentPassword: DEFAULT_PASSWORD, newPassword: NEW_PASSWORD }))
        .status,
    ).toBe(429);

    // Another account isn't affected.
    const someoneElse = await registerUser(app);
    expect(
      (
        await changePassword(someoneElse, {
          currentPassword: DEFAULT_PASSWORD,
          newPassword: NEW_PASSWORD,
        })
      ).status,
    ).toBe(200);
  });
});
