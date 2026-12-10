/**
 * Protected routes must accept exactly the access tokens this API issued, for a
 * live session, and nothing else.
 */
import type { Express } from 'express';
import { decodeJwt, decodeProtectedHeader } from 'jose';
import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../../../src/app.js';
import { prisma, resetDatabase } from '../../helpers/db.js';
import { getMe, registerUser, signTestJwt } from '../../helpers/auth.js';

let app: Express;

beforeEach(async () => {
  await resetDatabase();
  app = createApp();
});

afterEach(() => {
  vi.useRealTimers();
});

describe('issued access tokens', () => {
  it('carry the user, session, issuer, audience, type and a 15 minute lifetime', async () => {
    const { accessToken, userId } = await registerUser(app);
    const session = await prisma.session.findFirstOrThrow({ where: { userId } });

    const header = decodeProtectedHeader(accessToken);
    const claims = decodeJwt(accessToken);

    expect(header).toEqual({ alg: 'HS256', typ: 'at+jwt' });
    expect(claims).toMatchObject({ sub: userId, sid: session.id, iss: 'crm-api', aud: 'crm-api' });
    expect(claims.jti).toEqual(expect.any(String));
    expect((claims.exp ?? 0) - (claims.iat ?? 0)).toBe(900);
  });

  it('are unique per login even within the same second', async () => {
    const { accessToken: first } = await registerUser(app);
    const { accessToken: second } = await registerUser(app);
    expect(first).not.toBe(second);
  });
});

describe('authenticate middleware', () => {
  it('requires an Authorization header', async () => {
    const res = await request(app).get('/api/v1/auth/me');
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHORIZED');
  });

  it.each([
    ['no Bearer prefix', (token: string) => token],
    ['Basic scheme', (token: string) => `Basic ${token}`],
    ['lowercase bearer', (token: string) => `bearer ${token}`],
    ['not a JWT', () => 'Bearer not-a-jwt'],
  ])('rejects a malformed header (%s)', async (_name, build) => {
    const { accessToken } = await registerUser(app);
    const res = await request(app).get('/api/v1/auth/me').set('Authorization', build(accessToken));
    expect(res.status).toBe(401);
  });

  it('rejects a token whose signature has been tampered with', async () => {
    const { accessToken } = await registerUser(app);
    const [header, payload, signature = ''] = accessToken.split('.');
    const flipped = `${signature.slice(0, -2)}${signature.endsWith('AA') ? 'BB' : 'AA'}`;

    const res = await getMe(app, `${header}.${payload}.${flipped}`);
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHORIZED');
  });

  it('rejects a token whose claims were edited to impersonate another user', async () => {
    const victim = await registerUser(app);
    const attacker = await registerUser(app);
    const [header, , signature] = attacker.accessToken.split('.');
    const forgedPayload = Buffer.from(
      JSON.stringify({ ...decodeJwt(attacker.accessToken), sub: victim.userId }),
    ).toString('base64url');

    const res = await getMe(app, `${header}.${forgedPayload}.${signature}`);
    expect(res.status).toBe(401);
  });

  it('rejects a token signed with a different secret', async () => {
    const { userId } = await registerUser(app);
    const session = await prisma.session.findFirstOrThrow({ where: { userId } });
    const token = await signTestJwt({
      secret: 'some-other-secret-that-is-long-enough-123',
      claims: { sub: userId, sid: session.id },
    });

    expect((await getMe(app, token)).status).toBe(401);
  });

  it('rejects an unsigned (alg: none) token', async () => {
    const { userId } = await registerUser(app);
    const encode = (value: object) => Buffer.from(JSON.stringify(value)).toString('base64url');
    const now = Math.floor(Date.now() / 1000);
    const token = `${encode({ alg: 'none', typ: 'at+jwt' })}.${encode({
      sub: userId,
      sid: '00000000-0000-7000-8000-000000000000',
      iss: 'crm-api',
      aud: 'crm-api',
      iat: now,
      exp: now + 900,
    })}.`;

    expect((await getMe(app, token)).status).toBe(401);
  });

  it.each([
    ['wrong issuer', { issuer: 'someone-else' }],
    ['wrong audience', { audience: 'another-api' }],
    ['wrong token type', { header: { typ: 'JWT' } }],
    ['missing session claim', { omitSid: true }],
  ])('rejects a correctly signed token with the %s', async (_name, variant) => {
    const { userId } = await registerUser(app);
    const session = await prisma.session.findFirstOrThrow({ where: { userId } });
    const { omitSid, ...options } = variant as { omitSid?: boolean };
    const token = await signTestJwt({
      ...options,
      claims: omitSid ? { sub: userId } : { sub: userId, sid: session.id },
    });

    expect((await getMe(app, token)).status).toBe(401);
  });

  it('accepts a correctly signed token for a live session (control for the cases above)', async () => {
    const { userId } = await registerUser(app);
    const session = await prisma.session.findFirstOrThrow({ where: { userId } });
    const token = await signTestJwt({ claims: { sub: userId, sid: session.id } });

    expect((await getMe(app, token)).status).toBe(200);
  });

  it("rejects a valid token that points at another user's session", async () => {
    const alice = await registerUser(app);
    const bob = await registerUser(app);
    const bobsSession = await prisma.session.findFirstOrThrow({ where: { userId: bob.userId } });
    const token = await signTestJwt({ claims: { sub: alice.userId, sid: bobsSession.id } });

    expect((await getMe(app, token)).status).toBe(401);
  });

  it('reports TOKEN_EXPIRED once the access token is older than 15 minutes', async () => {
    const { accessToken } = await registerUser(app);

    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(Date.now() + 14 * 60 * 1000);
    expect((await getMe(app, accessToken)).status).toBe(200);

    vi.setSystemTime(Date.now() + 2 * 60 * 1000);
    const res = await getMe(app, accessToken);
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('TOKEN_EXPIRED');
  });

  it('rejects a refresh token presented as an access token', async () => {
    const { refreshToken } = await registerUser(app);
    expect((await getMe(app, refreshToken)).status).toBe(401);
  });

  it('rejects the token immediately once its session is revoked', async () => {
    const { accessToken, userId } = await registerUser(app);
    await prisma.session.updateMany({ where: { userId }, data: { revokedAt: new Date() } });

    const res = await getMe(app, accessToken);
    expect(res.status).toBe(401);
    expect(res.body.error.message).toMatch(/session has ended/);
  });

  it('rejects the token once the account is deleted', async () => {
    const { accessToken, userId } = await registerUser(app);
    await prisma.user.delete({ where: { id: userId } });

    expect((await getMe(app, accessToken)).status).toBe(401);
  });
});
