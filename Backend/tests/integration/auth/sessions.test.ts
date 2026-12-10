/** Logout, log out everywhere, and listing/revoking individual sessions. */
import type { Express } from 'express';
import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../../src/app.js';
import { prisma, resetDatabase } from '../../helpers/db.js';
import {
  cookieHeader,
  getMe,
  getRefreshCookie,
  login,
  refresh,
  registerUser,
} from '../../helpers/auth.js';

let app: Express;

beforeEach(async () => {
  await resetDatabase();
  app = createApp();
});

const bearer = (token: string) => ({ Authorization: `Bearer ${token}` });

describe('POST /auth/logout', () => {
  it('ends the session: cookie cleared, refresh and access tokens stop working', async () => {
    const session = await registerUser(app);

    const res = await request(app)
      .post('/api/v1/auth/logout')
      .set('Cookie', cookieHeader(session.refreshToken));

    expect(res.status).toBe(204);
    expect(getRefreshCookie(res)?.expires.getTime()).toBeLessThan(Date.now());
    expect((await refresh(app, session.refreshToken)).status).toBe(401);
    expect((await getMe(app, session.accessToken)).status).toBe(401);

    const stored = await prisma.session.findFirstOrThrow();
    expect(stored.revokedReason).toBe('LOGOUT');
  });

  it('only ends the current session', async () => {
    const first = await registerUser(app);
    const second = await login(app, first.email);

    await request(app).post('/api/v1/auth/logout').set('Cookie', cookieHeader(first.refreshToken));

    expect((await getMe(app, second.accessToken)).status).toBe(200);
    expect((await refresh(app, second.refreshToken)).status).toBe(200);
  });

  it('succeeds without a cookie or with an unknown one (idempotent)', async () => {
    expect((await request(app).post('/api/v1/auth/logout')).status).toBe(204);
    expect(
      (
        await request(app)
          .post('/api/v1/auth/logout')
          .set('Cookie', cookieHeader('y'.repeat(43)))
      ).status,
    ).toBe(204);
  });

  it('rejects logout requests from an untrusted origin', async () => {
    const session = await registerUser(app);

    const res = await request(app)
      .post('/api/v1/auth/logout')
      .set('Origin', 'https://evil.example')
      .set('Cookie', cookieHeader(session.refreshToken));

    expect(res.status).toBe(403);
    expect((await getMe(app, session.accessToken)).status).toBe(200);
  });
});

describe('POST /auth/logout-all', () => {
  it("revokes every one of the user's sessions but nobody else's", async () => {
    const alice = await registerUser(app);
    const aliceOther = await login(app, alice.email);
    const bob = await registerUser(app);

    const res = await request(app).post('/api/v1/auth/logout-all').set(bearer(alice.accessToken));

    expect(res.status).toBe(204);
    for (const session of [alice, aliceOther]) {
      expect((await getMe(app, session.accessToken)).status).toBe(401);
      expect((await refresh(app, session.refreshToken)).status).toBe(401);
    }
    expect((await getMe(app, bob.accessToken)).status).toBe(200);
  });

  it('requires authentication', async () => {
    expect((await request(app).post('/api/v1/auth/logout-all')).status).toBe(401);
  });
});

describe('GET /auth/sessions', () => {
  it('lists active sessions and marks the current one', async () => {
    const first = await registerUser(app);
    const second = await login(app, first.email);
    await request(app).post('/api/v1/auth/logout').set('Cookie', cookieHeader(first.refreshToken));
    const third = await request(app)
      .post('/api/v1/auth/login')
      .set('User-Agent', 'Test Browser/1.0')
      .send({ email: first.email, password: 'correct horse battery staple' });

    const res = await request(app).get('/api/v1/auth/sessions').set(bearer(second.accessToken));

    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(2); // the logged-out session is excluded
    expect(res.body.data.filter((s: { current: boolean }) => s.current)).toHaveLength(1);
    expect(res.body.data).toEqual(
      expect.arrayContaining([expect.objectContaining({ userAgent: 'Test Browser/1.0' })]),
    );
    expect(third.status).toBe(200);
  });

  it("never shows another user's sessions", async () => {
    const alice = await registerUser(app);
    await registerUser(app);

    const res = await request(app).get('/api/v1/auth/sessions').set(bearer(alice.accessToken));
    expect(res.body.data).toHaveLength(1);
  });
});

describe('DELETE /auth/sessions/:sessionId', () => {
  it('signs out another device', async () => {
    const laptop = await registerUser(app);
    const phone = await login(app, laptop.email);
    const phoneSession = await prisma.session.findFirstOrThrow({ orderBy: { createdAt: 'desc' } });

    const res = await request(app)
      .delete(`/api/v1/auth/sessions/${phoneSession.id}`)
      .set(bearer(laptop.accessToken));

    expect(res.status).toBe(204);
    expect((await getMe(app, phone.accessToken)).status).toBe(401);
    expect((await refresh(app, phone.refreshToken)).status).toBe(401);
    expect((await getMe(app, laptop.accessToken)).status).toBe(200);
  });

  it("returns 404 for another user's session and leaves it alone", async () => {
    const alice = await registerUser(app);
    const bob = await registerUser(app);
    const bobsSession = await prisma.session.findFirstOrThrow({ where: { userId: bob.userId } });

    const res = await request(app)
      .delete(`/api/v1/auth/sessions/${bobsSession.id}`)
      .set(bearer(alice.accessToken));

    expect(res.status).toBe(404);
    expect((await getMe(app, bob.accessToken)).status).toBe(200);
  });

  it('validates the session id', async () => {
    const { accessToken } = await registerUser(app);
    const res = await request(app)
      .delete('/api/v1/auth/sessions/not-a-uuid')
      .set(bearer(accessToken));

    expect(res.status).toBe(400);
    expect(res.body.error.details[0].path).toBe('params.sessionId');
  });
});

describe('GET /auth/me', () => {
  it('returns the logged-in user without sensitive fields', async () => {
    const { accessToken, userId } = await registerUser(app);

    const res = await getMe(app, accessToken);

    expect(res.body.data.id).toBe(userId);
    expect(Object.keys(res.body.data).sort()).toEqual(
      ['businessName', 'createdAt', 'email', 'id', 'name', 'timezone'].sort(),
    );
  });
});
