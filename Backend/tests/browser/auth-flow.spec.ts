/**
 * Real-browser checks of the auth and cookie flow, in Chromium, Firefox and WebKit.
 *
 * pages/harness.html stands in for the frontend (served from FRONTEND, which is in
 * CORS_ORIGINS); pages/attacker.html is a malicious page served from a same-site and a
 * cross-site origin. See the "Browser tests" section of Backend/README.md.
 */
import {
  type BrowserContext,
  expect,
  type Page,
  request as apiRequest,
  test,
} from '@playwright/test';
import {
  ACCESS_TOKEN_TTL_SECONDS,
  API,
  CROSS_SITE_ATTACKER,
  dbScalar,
  FRONTEND,
  SAME_SITE_ATTACKER,
} from './setup.js';

// --- What the pages expose on `window` ----------------------------------------

interface ApiResult {
  status: number;
  // Raw JSON from the API; each assertion reads the field it checks.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  body: any;
  refreshed?: boolean;
  loggedOut?: boolean;
}

declare global {
  interface Window {
    app: {
      register(input: Record<string, string>): Promise<ApiResult>;
      login(email: string, password: string): Promise<ApiResult>;
      refresh(): Promise<ApiResult>;
      logout(): Promise<ApiResult>;
      me(): Promise<ApiResult>;
      authedGet(path: string): Promise<ApiResult>;
      documentCookie(): string;
      hasAccessToken(): boolean;
    };
    attack: {
      post(
        path: string,
        body?: unknown,
      ): Promise<{ readable: boolean; status?: number; text?: string; error?: string }>;
      submitForm(id: string, frameName?: string): void;
    };
  }
}

// --- Helpers -------------------------------------------------------------------

const PASSWORD = 'a long enough browser test password';
const COOKIE = 'crm_refresh_token';
let email = '';

/**
 * Playwright's WebKit build for Windows uses a different network stack from Safari
 * (macOS/iOS): it ignores SameSite, crashes on cross-site form navigations, and doesn't
 * report headers of some requests. Those steps are adapted on that platform only.
 */
const isWindowsWebKit = (browserName: string) =>
  browserName === 'webkit' && process.platform === 'win32';

/**
 * WebKit on other platforms can't follow a cross-site form POST to the API as a top-level
 * navigation under Playwright: the cross-site hop and the API's Cross-Origin-Opener-Policy
 * header each start a process swap, and Playwright's WebKit driver fails an internal
 * assertion ("Assertion error") when the second begins before the first has committed.
 * There the form is submitted into an iframe instead, which never swaps processes;
 * SameSite=Lax withholds the cookie from a cross-site POST in a frame just the same.
 */
const CROSS_SITE_FORM_FRAME = 'csrf-frame';

/**
 * Chromium and Firefox are known to enforce SameSite, so they must. For WebKit (whose
 * support differs between platform builds) it's detected from the stored cookie and
 * recorded as a known gap when missing. What our API controls is asserted everywhere:
 * it sends SameSite=Lax, and the Origin check blocks cross-origin requests regardless.
 */
function mustEnforceSameSite(browserName: string) {
  return browserName !== 'webkit';
}

function noteSameSiteGap(browserName: string, detail: string) {
  test.info().annotations.push({
    type: 'known gap',
    description: `${browserName} on ${process.platform} doesn't enforce SameSite (${detail}); the Origin check is what blocks cross-site requests`,
  });
}

async function openLoggedIn(context: BrowserContext) {
  const page = await context.newPage();
  await page.goto(FRONTEND);
  const res = await page.evaluate(([e, p]) => window.app.login(e, p), [email, PASSWORD] as const);
  expect(res.status, JSON.stringify(res.body)).toBe(200);
  return { page, loginBody: res.body as unknown };
}

/** The refresh cookie as the browser itself would send it to `url`. */
async function cookieFor(context: BrowserContext, url = `${API}/auth/refresh`) {
  return (await context.cookies(url)).find((c) => c.name === COOKIE);
}

async function requireCookie(context: BrowserContext) {
  const cookie = await cookieFor(context);
  if (!cookie) throw new Error('Expected a refresh cookie in the browser');
  return cookie;
}

const me = (page: Page) => page.evaluate(() => window.app.me());
const refresh = (page: Page) => page.evaluate(() => window.app.refresh());

/** Rotated tokens and revoked sessions for this browser's user: must not change under attack. */
async function authStateSnapshot() {
  return {
    rotatedTokens: await dbScalar(
      `SELECT count(*) FROM "RefreshToken" t JOIN "Session" s ON s.id = t."sessionId"
       JOIN "User" u ON u.id = s."userId" WHERE u.email = $1 AND t."rotatedAt" IS NOT NULL`,
      [email],
    ),
    revokedSessions: await dbScalar(
      `SELECT count(*) FROM "Session" s JOIN "User" u ON u.id = s."userId"
       WHERE u.email = $1 AND s."revokedAt" IS NOT NULL`,
      [email],
    ),
  };
}

test.beforeAll(async ({ browser, browserName }) => {
  email = `browser-${browserName}@example.com`;
  const context = await browser.newContext();
  const page = await context.newPage();
  await page.goto(FRONTEND);
  const res = await page.evaluate((input) => window.app.register(input), {
    name: 'Browser Tester',
    businessName: 'Browser Co',
    email,
    password: PASSWORD,
  });
  // 409 = registered by an earlier worker in this run (workers restart after a failure).
  expect([201, 409], JSON.stringify(res.body)).toContain(res.status);
  await context.close();
});

// --- Tests ---------------------------------------------------------------------

test.describe('cookie handling', () => {
  test('login stores the refresh token as an httpOnly cookie that page scripts cannot read', async ({
    context,
    browserName,
  }) => {
    const loginResponse = context.waitForEvent('response', (r) => r.url() === `${API}/auth/login`);
    const { page, loginBody } = await openLoggedIn(context);

    const setCookie = (await (await loginResponse).allHeaders())['set-cookie'];
    expect(setCookie).toMatch(/HttpOnly/i);
    expect(setCookie).toMatch(/SameSite=Lax/i);
    expect(setCookie).toContain('Path=/api/v1/auth');

    const cookie = await requireCookie(context);
    expect(cookie.httpOnly).toBe(true);
    expect(cookie.path).toBe('/api/v1/auth');
    if (mustEnforceSameSite(browserName) || cookie.sameSite === 'Lax') {
      expect(cookie.sameSite).toBe('Lax');
    } else {
      noteSameSiteGap(browserName, `stored as ${cookie.sameSite}`);
    }
    expect(cookie.secure).toBe(false); // COOKIE_SECURE is off outside production (http://localhost)
    const daysLeft = (cookie.expires * 1000 - Date.now()) / 86_400_000;
    expect(daysLeft).toBeGreaterThan(6.9);
    expect(daysLeft).toBeLessThanOrEqual(7);

    expect(await page.evaluate(() => window.app.documentCookie())).not.toContain(COOKIE);
    expect(JSON.stringify(loginBody)).not.toContain(cookie.value);
  });

  test('the browser only sends the cookie to /api/v1/auth', async ({ context }) => {
    const { page } = await openLoggedIn(context);

    expect(await cookieFor(context, `${API}/auth/refresh`)).toBeDefined();
    expect(await cookieFor(context, `${API}/health`)).toBeUndefined();
    expect(await cookieFor(context, `${API}/customers`)).toBeUndefined();

    // And on the wire: /auth/me (inside the cookie path) gets it, /health does not.
    const sent: Record<string, string | undefined> = {};
    page.on('request', (req) => {
      if (!req.url().startsWith(API)) return;
      void req.allHeaders().then((headers) => {
        sent[new URL(req.url()).pathname] = headers.cookie;
      });
    });
    await me(page);
    await page.evaluate((url) => fetch(url, { credentials: 'include' }), `${API}/health`);
    await page.waitForTimeout(200);
    expect(sent['/api/v1/auth/me']).toContain(COOKIE);
    expect(sent['/api/v1/health']).toBeUndefined();
  });
});

test.describe('access and refresh tokens', () => {
  test('the access token authenticates protected calls as the right user', async ({ context }) => {
    const { page } = await openLoggedIn(context);
    const res = await me(page);

    expect(res.status).toBe(200);
    expect(res.body.data.email).toBe(email);
  });

  test('refresh rotates the cookie, and a page reload restores the session from it', async ({
    context,
  }) => {
    const { page } = await openLoggedIn(context);
    const before = (await requireCookie(context)).value;

    expect((await refresh(page)).status).toBe(200);
    expect((await requireCookie(context)).value).not.toBe(before);

    // Reload: the in-memory access token is gone, the httpOnly cookie is not.
    await page.reload();
    expect(await page.evaluate(() => window.app.hasAccessToken())).toBe(false);
    expect((await me(page)).status).toBe(401);

    const restored = await refresh(page);
    expect(restored.status).toBe(200);
    expect(restored.body.data.user.email).toBe(email);
    expect((await me(page)).status).toBe(200);
  });

  test('two tabs refreshing at the same moment do not log the user out', async ({ context }) => {
    const { page: tab1 } = await openLoggedIn(context);
    const tab2 = await context.newPage();
    await tab2.goto(FRONTEND);

    const results = await Promise.all([refresh(tab1), refresh(tab2)]);
    const statuses = results.map((r) => r.status);
    expect(statuses).toContain(200);
    for (const status of statuses) expect([200, 409]).toContain(status);

    // Whichever tab got REFRESH_CONFLICT retries and succeeds with the updated cookie.
    for (const [i, tab] of [tab1, tab2].entries()) {
      if (results[i]?.status === 409) expect((await refresh(tab)).status).toBe(200);
      expect((await me(tab)).status).toBe(200);
    }
  });

  test('an expired access token is refreshed transparently', async ({ context }) => {
    test.slow();
    const { page } = await openLoggedIn(context);

    await page.waitForTimeout(ACCESS_TOKEN_TTL_SECONDS * 1000 + 1000);
    const direct = await me(page);
    expect(direct.status).toBe(401);
    expect(direct.body.error.code).toBe('TOKEN_EXPIRED');

    const viaClient = await page.evaluate(() => window.app.authedGet('/auth/me'));
    expect(viaClient.status).toBe(200);
    expect(viaClient.refreshed).toBe(true);
  });
});

test.describe('session revocation', () => {
  test('a stolen refresh token replayed later revokes the session and logs the browser out', async ({
    context,
  }) => {
    const { page } = await openLoggedIn(context);
    const stolen = (await requireCookie(context)).value;

    expect((await refresh(page)).status).toBe(200); // the victim's tab rotates the token
    await page.waitForTimeout(11_000); // past the 10s grace window

    const attacker = await apiRequest.newContext();
    const replay = await attacker.post(`${API}/auth/refresh`, {
      headers: { Cookie: `${COOKIE}=${stolen}` },
    });
    expect(replay.status()).toBe(401);
    await attacker.dispose();

    // The victim's own (newer) token is now dead too, and the browser drops the cookie.
    expect((await refresh(page)).status).toBe(401);
    expect(await cookieFor(context)).toBeUndefined();
    expect((await me(page)).status).toBe(401);
  });

  test('logout clears the cookie and ends the session', async ({ context }) => {
    const { page } = await openLoggedIn(context);

    expect((await page.evaluate(() => window.app.logout())).status).toBe(204);
    expect(await cookieFor(context)).toBeUndefined();
    expect((await refresh(page)).status).toBe(401);
    expect((await me(page)).status).toBe(401);
  });
});

test.describe('other origins', () => {
  for (const origin of [SAME_SITE_ATTACKER, CROSS_SITE_ATTACKER]) {
    test(`a page on ${origin} cannot read API responses (CORS)`, async ({ context }) => {
      const page = await context.newPage();
      await page.goto(origin);
      const result = await page.evaluate(
        ([e, p]) => window.attack.post('/auth/login', { email: e, password: p }),
        [email, PASSWORD] as const,
      );
      expect(result.readable).toBe(false);
    });
  }

  test('a same-site page that gets the cookie sent still cannot use it (CSRF)', async ({
    context,
    browserName,
  }) => {
    const { page: victim } = await openLoggedIn(context);
    const before = (await requireCookie(context)).value;
    const serverStateBefore = await authStateSnapshot();
    const attacker = await context.newPage();
    await attacker.goto(SAME_SITE_ATTACKER);

    // fetch with the victim's cookies: the answer is unreadable (CORS). Playwright can't show
    // headers of CORS-blocked requests, so the effect is checked server-side below.
    const fetched = await attacker.evaluate(() => window.attack.post('/auth/refresh'));
    expect(fetched.readable).toBe(false);

    // Hidden form posts: top-level navigations, no JavaScript fetch involved.
    for (const form of ['csrf-refresh', 'csrf-logout']) {
      await attacker.goto(SAME_SITE_ATTACKER);
      const submitted = attacker.waitForRequest((r) => r.url().startsWith(`${API}/auth/`));
      await attacker.evaluate((id) => window.attack.submitForm(id), form);
      const request = await submitted;
      if (!isWindowsWebKit(browserName)) {
        // Same site, so the browser DOES attach the cookie: SameSite alone wouldn't stop this.
        expect((await request.allHeaders()).cookie).toContain(COOKIE);
      }
      await attacker.waitForURL((url) => url.href.startsWith(`${API}/auth/`));
      expect(await attacker.textContent('body')).toContain('FORBIDDEN'); // the API's 403
    }

    // Server-side proof that none of it worked: no token consumed, no session ended.
    expect(await authStateSnapshot()).toEqual(serverStateBefore);
    expect((await me(victim)).status).toBe(200);
    expect((await requireCookie(context)).value).toBe(before);
    expect((await refresh(victim)).status).toBe(200);
  });

  test('a cross-site page does not even get the cookie sent (SameSite=Lax)', async ({
    context,
    browserName,
  }) => {
    const { page: victim } = await openLoggedIn(context);
    const serverStateBefore = await authStateSnapshot();
    const attacker = await context.newPage();
    await attacker.goto(CROSS_SITE_ATTACKER);

    const storedSameSite = (await requireCookie(context)).sameSite;

    if (isWindowsWebKit(browserName)) {
      // Can't do cross-site form navigations here (see isWindowsWebKit): attack with a
      // credentialed fetch instead. The Origin check must stop it.
      noteSameSiteGap(browserName, `stored as ${storedSameSite}`);
      const fetched = await attacker.evaluate(() => window.attack.post('/auth/logout'));
      expect(fetched.readable).toBe(false);
    } else {
      const inFrame = browserName === 'webkit'; // see CROSS_SITE_FORM_FRAME
      const formRequest = attacker.waitForRequest(`${API}/auth/logout`);
      await attacker.evaluate(([frameName]) => window.attack.submitForm('csrf-logout', frameName), [
        inFrame ? CROSS_SITE_FORM_FRAME : undefined,
      ] as const);
      const request = await formRequest;
      const sentCookie = (await request.allHeaders()).cookie ?? '';
      if (mustEnforceSameSite(browserName) || storedSameSite === 'Lax') {
        expect(sentCookie).not.toContain(COOKIE);
      } else {
        noteSameSiteGap(browserName, `cookie sent cross-site: ${sentCookie.includes(COOKIE)}`);
      }
      if (inFrame) {
        // The API's frame-ancestors/X-Frame-Options stop the frame rendering the answer,
        // so check the API's 403 on the response itself.
        expect((await request.response())?.status()).toBe(403);
      } else {
        await attacker.waitForURL((url) => url.href.startsWith(`${API}/auth/`));
        expect(await attacker.textContent('body')).toContain('FORBIDDEN');
      }
    }

    // Blocked in every browser, SameSite support or not: the session is untouched.
    expect(await authStateSnapshot()).toEqual(serverStateBefore);
    expect((await me(victim)).status).toBe(200);
  });
});

test('the API docs page renders with the security headers in place', async ({ page }) => {
  const problems: string[] = [];
  page.on('console', (msg) => {
    if (msg.type() === 'error') problems.push(msg.text());
  });
  page.on('pageerror', (err) => problems.push(String(err)));

  await page.goto(`${API}/docs/`);
  await expect(page.locator('.swagger-ui .info .title')).toContainText('CRM API');
  await expect(page.getByText('/auth/login', { exact: true })).toBeVisible();
  expect(problems.filter((p) => /Content.Security.Policy|CSP|Refused/i.test(p))).toEqual([]);
});
