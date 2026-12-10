import type { Express } from 'express';
import { SignJWT } from 'jose';
import request from 'supertest';
import { REFRESH_COOKIE_NAME } from '../../src/modules/auth/cookies.js';

export const DEFAULT_PASSWORD = 'correct horse battery staple';
export const TRUSTED_ORIGIN = 'http://localhost:5173';

let sequence = 0;

export function newUserInput(overrides: Record<string, unknown> = {}) {
  sequence += 1;
  return {
    name: `Test User ${sequence}`,
    businessName: 'Test Business',
    email: `auth-user-${sequence}@example.com`,
    password: DEFAULT_PASSWORD,
    ...overrides,
  };
}

/** Parses our refresh cookie out of a response's Set-Cookie headers. */
export function getRefreshCookie(res: request.Response) {
  const raw = res.headers['set-cookie'] as unknown as string[] | undefined;
  const header = raw?.find((cookie) => cookie.startsWith(`${REFRESH_COOKIE_NAME}=`));
  if (!header) return undefined;
  const [pair = '', ...attributes] = header.split(';').map((part) => part.trim());
  return {
    header,
    value: decodeURIComponent(pair.slice(REFRESH_COOKIE_NAME.length + 1)),
    attributes: attributes.map((attribute) => attribute.toLowerCase()),
    expires: new Date(attributes.find((a) => a.startsWith('Expires='))?.slice(8) ?? NaN),
  };
}

export const cookieHeader = (refreshToken: string) => `${REFRESH_COOKIE_NAME}=${refreshToken}`;

export interface LoggedIn {
  userId: string;
  email: string;
  accessToken: string;
  refreshToken: string;
}

function toLoggedIn(res: request.Response): LoggedIn {
  const cookie = getRefreshCookie(res);
  if (!cookie)
    throw new Error(`No refresh cookie (status ${res.status}): ${JSON.stringify(res.body)}`);
  return {
    userId: res.body.data.user.id,
    email: res.body.data.user.email,
    accessToken: res.body.data.accessToken,
    refreshToken: cookie.value,
  };
}

export async function registerUser(app: Express, overrides: Record<string, unknown> = {}) {
  const res = await request(app).post('/api/v1/auth/register').send(newUserInput(overrides));
  if (res.status !== 201) throw new Error(`Register failed: ${JSON.stringify(res.body)}`);
  return toLoggedIn(res);
}

export async function login(app: Express, email: string, password = DEFAULT_PASSWORD) {
  const res = await request(app).post('/api/v1/auth/login').send({ email, password });
  if (res.status !== 200) throw new Error(`Login failed: ${JSON.stringify(res.body)}`);
  return toLoggedIn(res);
}

export function refresh(app: Express, refreshToken?: string) {
  const req = request(app).post('/api/v1/auth/refresh');
  return refreshToken ? req.set('Cookie', cookieHeader(refreshToken)) : req;
}

export function getMe(app: Express, accessToken: string) {
  return request(app).get('/api/v1/auth/me').set('Authorization', `Bearer ${accessToken}`);
}

/** Signs an arbitrary JWT, for forging tokens the API must reject. */
export function signTestJwt(options: {
  secret?: string;
  header?: Record<string, unknown>;
  claims?: Record<string, unknown>;
  issuer?: string;
  audience?: string;
  expiresIn?: string;
}) {
  const secret = options.secret ?? process.env.JWT_ACCESS_SECRET ?? '';
  return new SignJWT({ ...options.claims })
    .setProtectedHeader({ alg: 'HS256', typ: 'at+jwt', ...options.header })
    .setIssuer(options.issuer ?? 'crm-api')
    .setAudience(options.audience ?? 'crm-api')
    .setIssuedAt()
    .setExpirationTime(options.expiresIn ?? '15m')
    .sign(new TextEncoder().encode(secret));
}
