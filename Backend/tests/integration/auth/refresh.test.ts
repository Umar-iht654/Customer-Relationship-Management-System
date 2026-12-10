/** Refresh-token rotation, reuse detection and session expiry. */
import type { Express } from 'express';
import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../../../src/app.js';
import { REFRESH_REUSE_GRACE_MS } from '../../../src/modules/auth/auth.service.js';
import { prisma, resetDatabase } from '../../helpers/db.js';
import {
  TRUSTED_ORIGIN,
  cookieHeader,
  getMe,
  getRefreshCookie,
  refresh,
  registerUser,
} from '../../helpers/auth.js';

const DAY = 24 * 60 * 60 * 1000;
let app: Express;

beforeEach(async () => {
  await resetDatabase();
  app = createApp();
});

afterEach(() => {
  vi.useRealTimers();
});

/** Moves the clock (Date only, so database I/O keeps working normally). */
function advanceTime(ms: number) {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(Date.now() + ms);
}

describe('POST /auth/refresh: rotation', () => {
  it('issues a new access token and a new refresh token', async () => {
    const session = await registerUser(app);

    const res = await refresh(app, session.refreshToken);

    expect(res.status).toBe(200);
    expect(res.headers['cache-control']).toBe('no-store');
    expect(res.body.data.user.id).toBe(session.userId);
    const newRefresh = getRefreshCookie(res)?.value;
    expect(newRefresh).toBeDefined();
    expect(newRefresh).not.toBe(session.refreshToken);
    expect((await getMe(app, res.body.data.accessToken)).status).toBe(200);
  });

  it('keeps the same session (no new login is created)', async () => {
    const session = await registerUser(app);
    await refresh(app, session.refreshToken);

    expect(await prisma.session.count()).toBe(1);
    const tokens = await prisma.refreshToken.findMany({ orderBy: { createdAt: 'asc' } });
    expect(tokens).toHaveLength(2);
    expect(tokens[0]?.rotatedAt).not.toBeNull();
    expect(tokens[1]?.rotatedAt).toBeNull();
  });

  it('can be chained: each new token can be refreshed in turn', async () => {
    let token = (await registerUser(app)).refreshToken;
    for (let i = 0; i < 3; i += 1) {
      const res = await refresh(app, token);
      expect(res.status).toBe(200);
      token = getRefreshCookie(res)?.value ?? '';
    }
  });

  it('recovers from an expired access token', async () => {
    const session = await registerUser(app);
    advanceTime(16 * 60 * 1000);
    expect((await getMe(app, session.accessToken)).body.error.code).toBe('TOKEN_EXPIRED');

    const res = await refresh(app, session.refreshToken);
    expect(res.status).toBe(200);
    expect((await getMe(app, res.body.data.accessToken)).status).toBe(200);
  });

  it('requires a refresh cookie', async () => {
    const res = await refresh(app);
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHORIZED');
  });

  it('rejects an unknown refresh token and clears the cookie', async () => {
    const res = await refresh(app, 'x'.repeat(43));

    expect(res.status).toBe(401);
    expect(getRefreshCookie(res)?.expires.getTime()).toBeLessThan(Date.now());
  });
});

describe('POST /auth/refresh: reuse detection', () => {
  it('revokes the whole session when a rotated token is replayed', async () => {
    const original = await registerUser(app);
    const rotated = await refresh(app, original.refreshToken);
    const latestRefresh = getRefreshCookie(rotated)?.value ?? '';
    const latestAccess = rotated.body.data.accessToken as string;

    // An attacker replays the stolen original token after the grace window.
    advanceTime(REFRESH_REUSE_GRACE_MS + 1000);
    const replay = await refresh(app, original.refreshToken);

    expect(replay.status).toBe(401);
    expect(replay.body.error.code).toBe('UNAUTHORIZED');
    const session = await prisma.session.findFirstOrThrow({ where: { userId: original.userId } });
    expect(session.revokedReason).toBe('REFRESH_TOKEN_REUSE');

    // Neither the legitimate user's newest tokens nor the attacker's work any more.
    expect((await refresh(app, latestRefresh)).status).toBe(401);
    expect((await getMe(app, latestAccess)).status).toBe(401);
  });

  it('treats a replay within the grace window as a race, not theft', async () => {
    const original = await registerUser(app);
    const rotated = await refresh(app, original.refreshToken);

    const replay = await refresh(app, original.refreshToken);

    expect(replay.status).toBe(409);
    expect(replay.body.error.code).toBe('REFRESH_CONFLICT');
    // The cookie set by the winning request must not be wiped.
    expect(getRefreshCookie(replay)).toBeUndefined();
    const session = await prisma.session.findFirstOrThrow();
    expect(session.revokedAt).toBeNull();
    expect((await refresh(app, getRefreshCookie(rotated)?.value)).status).toBe(200);
  });

  it('lets one of two back-to-back refreshes win and tells the other to retry (race guard itself: session-repository.test.ts)', async () => {
    const { refreshToken } = await registerUser(app);

    const results = await Promise.all([refresh(app, refreshToken), refresh(app, refreshToken)]);

    expect(results.map((r) => r.status).sort()).toEqual([200, 409]);
    expect(await prisma.refreshToken.count({ where: { rotatedAt: null } })).toBe(1);
    expect((await prisma.session.findFirstOrThrow()).revokedAt).toBeNull();
  });

  it("doesn't affect the user's other sessions", async () => {
    const first = await registerUser(app);
    const secondLogin = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: first.email, password: 'correct horse battery staple' });
    const secondRefresh = getRefreshCookie(secondLogin)?.value;

    await refresh(app, first.refreshToken);
    advanceTime(REFRESH_REUSE_GRACE_MS + 1000);
    await refresh(app, first.refreshToken); // reuse: first session revoked

    expect((await refresh(app, secondRefresh)).status).toBe(200);
  });
});

describe('POST /auth/refresh: expiry', () => {
  it('ends a session left unused for longer than the 7 day idle timeout', async () => {
    const { refreshToken } = await registerUser(app);

    advanceTime(7 * DAY + 60_000);
    const res = await refresh(app, refreshToken);

    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('SESSION_EXPIRED');
    expect(getRefreshCookie(res)?.expires.getTime()).toBeLessThan(Date.now());
  });

  it('extends the idle timeout each time the session is used', async () => {
    let token = (await registerUser(app)).refreshToken;

    for (let i = 0; i < 3; i += 1) {
      advanceTime(6 * DAY); // under 7 days each time, 18 days in total
      const res = await refresh(app, token);
      expect(res.status).toBe(200);
      token = getRefreshCookie(res)?.value ?? '';
    }
  });

  it('ends every session after 30 days however often it is refreshed', async () => {
    const registered = await registerUser(app);
    const session = await prisma.session.findFirstOrThrow();
    const sessionEnd = session.expiresAt.getTime();
    let token = registered.refreshToken;

    // Refresh every 6 days up to day 24...
    for (let day = 6; day <= 24; day += 6) {
      advanceTime(6 * DAY);
      const res = await refresh(app, token);
      expect(res.status).toBe(200);
      token = getRefreshCookie(res)?.value ?? '';

      // ...and the cookie/token never outlive the session.
      if (day === 24) {
        expect(getRefreshCookie(res)?.expires.getTime()).toBeLessThanOrEqual(sessionEnd);
        const latest = await prisma.refreshToken.findFirstOrThrow({ where: { rotatedAt: null } });
        expect(latest.expiresAt.getTime()).toBe(sessionEnd);
      }
    }

    advanceTime(6 * DAY + 60_000); // day 30 + 1 minute
    const res = await refresh(app, token);
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('SESSION_EXPIRED');
  });

  it('rejects a still-unexpired access token once its session passes its absolute expiry', async () => {
    const { accessToken, userId } = await registerUser(app);
    expect((await getMe(app, accessToken)).status).toBe(200);

    // The session reaches its 30-day end a few minutes into this access token's life.
    await prisma.session.updateMany({
      where: { userId },
      data: { expiresAt: new Date(Date.now() - 1000) },
    });

    expect((await getMe(app, accessToken)).status).toBe(401);
  });

  it('fails if the account was deleted', async () => {
    const { refreshToken, userId } = await registerUser(app);
    await prisma.user.delete({ where: { id: userId } });

    expect((await refresh(app, refreshToken)).status).toBe(401);
  });
});

describe('POST /auth/refresh: CSRF protection', () => {
  it('rejects requests from an untrusted browser origin', async () => {
    const { refreshToken } = await registerUser(app);

    const res = await request(app)
      .post('/api/v1/auth/refresh')
      .set('Origin', 'https://evil.example')
      .set('Cookie', cookieHeader(refreshToken));

    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('FORBIDDEN');
    // The token wasn't consumed.
    expect(await prisma.refreshToken.count({ where: { rotatedAt: { not: null } } })).toBe(0);
  });

  it('accepts requests from the configured frontend origin', async () => {
    const { refreshToken } = await registerUser(app);

    const res = await request(app)
      .post('/api/v1/auth/refresh')
      .set('Origin', TRUSTED_ORIGIN)
      .set('Cookie', cookieHeader(refreshToken));

    expect(res.status).toBe(200);
    expect(res.headers['access-control-allow-credentials']).toBe('true');
  });
});
