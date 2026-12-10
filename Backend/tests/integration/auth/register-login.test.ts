import type { Express } from 'express';
import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../../src/app.js';
import { prisma, resetDatabase } from '../../helpers/db.js';
import {
  DEFAULT_PASSWORD,
  getMe,
  getRefreshCookie,
  login,
  newUserInput,
  registerUser,
} from '../../helpers/auth.js';

let app: Express;

beforeEach(async () => {
  await resetDatabase();
  app = createApp();
});

describe('POST /auth/register', () => {
  it('creates the account, logs it in and never exposes the password hash', async () => {
    const input = newUserInput({ timezone: 'Europe/London' });
    const res = await request(app).post('/api/v1/auth/register').send(input);

    expect(res.status).toBe(201);
    expect(res.body.data.user).toEqual({
      id: expect.stringMatching(/^[0-9a-f-]{36}$/),
      name: input.name,
      businessName: input.businessName,
      email: input.email,
      timezone: 'Europe/London',
      createdAt: expect.any(String),
    });
    expect(res.body.data.accessToken).toEqual(expect.any(String));
    expect(new Date(res.body.data.accessTokenExpiresAt).getTime()).toBeGreaterThan(Date.now());
    expect(JSON.stringify(res.body)).not.toMatch(/passwordHash|argon2|refreshToken/i);
    expect(res.headers['cache-control']).toBe('no-store');

    const stored = await prisma.user.findUniqueOrThrow({ where: { id: res.body.data.user.id } });
    expect(stored.passwordHash).toMatch(/^\$argon2id\$/);
    expect(stored.passwordHash).not.toContain(DEFAULT_PASSWORD);
  });

  it('sets the refresh token as a locked-down cookie, not in the body', async () => {
    const res = await request(app).post('/api/v1/auth/register').send(newUserInput());
    const cookie = getRefreshCookie(res);

    expect(cookie?.value).toMatch(/^[\w-]{43}$/);
    expect(cookie?.attributes).toEqual(
      expect.arrayContaining(['httponly', 'path=/api/v1/auth', 'samesite=lax']),
    );
    // COOKIE_SECURE defaults to false outside production so it works over http://localhost.
    expect(cookie?.attributes).not.toContain('secure');

    // Only a hash of the token is stored.
    const tokens = await prisma.refreshToken.findMany();
    expect(tokens).toHaveLength(1);
    expect(tokens[0]?.tokenHash).toMatch(/^[0-9a-f]{64}$/);
    expect(tokens[0]?.tokenHash).not.toBe(cookie?.value);
  });

  it('normalises email case/whitespace and canonicalises the time zone', async () => {
    const res = await request(app)
      .post('/api/v1/auth/register')
      .send(newUserInput({ email: '  Jane.Doe@Example.COM ', timezone: 'america/new_york' }));

    expect(res.status).toBe(201);
    expect(res.body.data.user.email).toBe('jane.doe@example.com');
    expect(res.body.data.user.timezone).toBe('America/New_York');
  });

  it.each(['+05:00', '-0330', 'GMT+5', 'Mars/Olympus_Mons'])(
    'rejects %s as a time zone (fixed offsets are misread by PostgreSQL)',
    async (timezone) => {
      const res = await request(app).post('/api/v1/auth/register').send(newUserInput({ timezone }));

      expect(res.status).toBe(400);
      expect(res.body.error.details[0]).toEqual({
        path: 'body.timezone',
        message: 'must be an IANA time zone name, e.g. Europe/London',
      });
    },
  );

  it('stores UTC aliases as UTC', async () => {
    const res = await request(app)
      .post('/api/v1/auth/register')
      .send(newUserInput({ timezone: 'Etc/UTC' }));
    expect(res.body.data.user.timezone).toBe('UTC');
  });

  it('defaults the time zone to UTC', async () => {
    const res = await request(app).post('/api/v1/auth/register').send(newUserInput());
    expect(res.body.data.user.timezone).toBe('UTC');
  });

  it('rejects a duplicate email regardless of case', async () => {
    await registerUser(app, { email: 'taken@example.com' });

    const res = await request(app)
      .post('/api/v1/auth/register')
      .send(newUserInput({ email: 'TAKEN@example.com' }));

    expect(res.status).toBe(409);
    expect(res.body.error).toMatchObject({
      code: 'CONFLICT',
      message: 'An account with this email already exists',
    });
  });

  it('validates every field and reports all problems at once', async () => {
    const res = await request(app).post('/api/v1/auth/register').send({
      name: '   ',
      email: 'not-an-email',
      password: 'short',
      timezone: 'Mars/Olympus_Mons',
    });

    expect(res.status).toBe(400);
    const paths = res.body.error.details.map((d: { path: string }) => d.path);
    expect(paths).toEqual(
      expect.arrayContaining([
        'body.name',
        'body.businessName',
        'body.email',
        'body.password',
        'body.timezone',
      ]),
    );
  });

  it('enforces the 15-128 character password length', async () => {
    const tooShort = await request(app)
      .post('/api/v1/auth/register')
      .send(newUserInput({ password: 'a'.repeat(14) }));
    const tooLong = await request(app)
      .post('/api/v1/auth/register')
      .send(newUserInput({ password: 'a'.repeat(129) }));
    const justRight = await request(app)
      .post('/api/v1/auth/register')
      .send(newUserInput({ password: 'a'.repeat(15) }));

    expect(tooShort.status).toBe(400);
    expect(tooLong.status).toBe(400);
    expect(justRight.status).toBe(201);
  });

  it('ignores fields the client must not control', async () => {
    const res = await request(app)
      .post('/api/v1/auth/register')
      .send(
        newUserInput({
          id: '00000000-0000-7000-8000-000000000000',
          passwordHash: 'attacker-controlled',
        }),
      );

    expect(res.status).toBe(201);
    expect(res.body.data.user.id).not.toBe('00000000-0000-7000-8000-000000000000');
    // The real password still works, so the injected hash was ignored.
    await expect(login(app, res.body.data.user.email)).resolves.toBeDefined();
  });
});

describe('POST /auth/login', () => {
  it('logs in with the right password and the token identifies that user', async () => {
    const registered = await registerUser(app);
    const session = await login(app, registered.email);

    const me = await getMe(app, session.accessToken);
    expect(me.status).toBe(200);
    expect(me.body.data).toMatchObject({ id: registered.userId, email: registered.email });
  });

  it('accepts the email in any case', async () => {
    const registered = await registerUser(app, { email: 'casey@example.com' });
    const session = await login(app, ' CASEY@Example.com ');
    expect(session.userId).toBe(registered.userId);
  });

  it('gives the same answer for a wrong password and an unknown email', async () => {
    const registered = await registerUser(app);

    const wrongPassword = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: registered.email, password: 'wrong password entirely' });
    const unknownEmail = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'nobody@example.com', password: DEFAULT_PASSWORD });

    for (const res of [wrongPassword, unknownEmail]) {
      expect(res.status).toBe(401);
      expect(res.body.error.code).toBe('INVALID_CREDENTIALS');
      expect(res.body.error.message).toBe('Incorrect email or password');
      expect(getRefreshCookie(res)).toBeUndefined();
    }
  });

  it('creates a separate session per login', async () => {
    const registered = await registerUser(app);
    const second = await login(app, registered.email);

    expect(second.refreshToken).not.toBe(registered.refreshToken);
    expect(await prisma.session.count({ where: { userId: registered.userId } })).toBe(2);
  });

  it("clears out the user's expired sessions", async () => {
    const registered = await registerUser(app);
    await prisma.session.create({
      data: {
        userId: registered.userId,
        expiresAt: new Date(Date.now() - 1000),
        lastUsedAt: new Date(Date.now() - 1000),
      },
    });
    expect(await prisma.session.count()).toBe(2);

    await login(app, registered.email);

    // The registration session and the new login remain; the expired one is gone.
    const sessions = await prisma.session.findMany();
    expect(sessions).toHaveLength(2);
    expect(sessions.every((s) => s.expiresAt.getTime() > Date.now())).toBe(true);
  });

  it('requires both fields', async () => {
    const res = await request(app).post('/api/v1/auth/login').send({ email: 'a@example.com' });
    expect(res.status).toBe(400);
    expect(res.body.error.details[0].path).toBe('body.password');
  });
});
