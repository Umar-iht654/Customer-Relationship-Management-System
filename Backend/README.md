# CRM Backend

REST API for the CRM: Node.js, Express 5, TypeScript, Prisma 7, PostgreSQL 18.

## Getting started

Requirements: Node.js 22.12+ (24 recommended) and Docker Desktop.

```bash
cd Backend
cp .env.example .env      # local settings
npm install               # also generates the Prisma client
npm run secret            # paste the output into JWT_ACCESS_SECRET in .env
npm run db:up             # start Postgres in Docker (host port 5433)
npm run db:deploy         # apply migrations
npm run db:seed           # optional: demo account demo@example.com / DemoPassword123!
npm run dev               # http://localhost:5000/api/v1/health
```

Interactive API docs: **http://localhost:5000/api/v1/docs** (OpenAPI JSON at `/api/v1/openapi.json`).

## Scripts

| Script                        | What it does                                                           |
| ----------------------------- | ---------------------------------------------------------------------- |
| `npm run dev`                 | Start the API with reload on change                                    |
| `npm run build` / `npm start` | Compile to `dist/` / run the compiled build                            |
| `npm test`                    | Run all tests (needs the Docker database running)                      |
| `npm run test:coverage`       | Tests with a coverage report in `coverage/`                            |
| `npm run test:browser`        | Optional real-browser auth tests (see [Browser tests](#browser-tests)) |
| `npm run check`               | Type-check, lint, format check and tests: run before pushing           |
| `npm run lint` / `format`     | ESLint / Prettier (`lint:fix`, `format` fix issues)                    |
| `npm run db:migrate`          | Create and apply a migration after editing `schema.prisma`             |
| `npm run db:reset`            | Drop the dev database, re-run all migrations and the seed              |
| `npm run db:studio`           | Browse the data in Prisma Studio                                       |
| `npm run db:down`             | Stop the database (data is kept)                                       |
| `npm run secret`              | Generate a random value for `JWT_ACCESS_SECRET`                        |

Tests use a separate `crm_test` database (see `.env.test`), so they never touch your dev data.

## Project structure

```
src/
  app.ts               Express app: middleware order, routes, error handling (no listen)
  server.ts            Starts the HTTP server, graceful shutdown
  routes.ts            Mounts each feature module under /api/v1
  config/env.ts        Environment variables, validated with Zod at startup
  lib/                 Shared clients: prisma, logger (pino), password hashing (argon2id)
  http/                handler() validation wrapper, response helpers
  middleware/          authenticate, error handler, rate limiting, trusted-origin (CSRF) check
  docs/                OpenAPI document and Swagger UI, generated from the Zod schemas
  errors/AppError.ts   Client-safe errors with stable error codes
  modules/<feature>/   One folder per feature:
    *.routes.ts        URL + middleware wiring
    *.controller.ts    HTTP only: validated input in, response out
    *.service.ts       Business rules
    *.repository.ts    The only layer that touches Prisma; every function takes userId
    *.schemas.ts       Zod request schemas (types are inferred from these)
    *.openapi.ts       The module's paths in the API docs
prisma/                schema.prisma, migrations, seed.ts
tests/                 unit/ and integration/ (supertest against the real test database),
                       browser/ (optional Playwright tests in real browsers)
```

## API conventions

- Base path: `/api/v1`.
- Success: `{ "data": ..., "meta"?: {...}, "warnings"?: [...] }`.
- Error: `{ "error": { "code": "VALIDATION_ERROR", "message": "...", "details"?: [...], "requestId": "..." } }`.
  `code` is stable and meant for clients to branch on; `requestId` matches the `X-Request-Id` header
  and the server logs.
- Validation: request params, query and body are validated with Zod. Unknown fields are dropped.
- Ownership: records belonging to another user return `404`, never `403`, so ids can't be probed.
- Caching: every response is sent with `Cache-Control: no-store` and no `ETag`, so private data
  isn't kept in browser or proxy caches.
- Logging: access logs record the path without the query string (search terms and emails stay out
  of logs), and database errors are logged by code, never by message.

## Authentication

| Endpoint                           | Auth           | Purpose                                     |
| ---------------------------------- | -------------- | ------------------------------------------- |
| `POST /auth/register`              | —              | Create an account (logs in)                 |
| `POST /auth/login`                 | —              | Log in                                      |
| `POST /auth/refresh`               | refresh cookie | New access token; rotates the refresh token |
| `POST /auth/logout`                | refresh cookie | End this session                            |
| `POST /auth/logout-all`            | access token   | End every session                           |
| `GET /auth/me`                     | access token   | The logged-in user                          |
| `PATCH /auth/me`                   | access token   | Change name, business name or time zone     |
| `POST /auth/password`              | access token   | Change password (signs out other sessions)  |
| `GET /auth/sessions`               | access token   | Active sessions (devices)                   |
| `DELETE /auth/sessions/:sessionId` | access token   | End one session                             |

**Tokens.** Login returns a 15-minute **access token** (JWT, HS256) in the body: send it as
`Authorization: Bearer <token>` and keep it in memory, not `localStorage`. The **refresh token** is
an opaque random value set as an `httpOnly` cookie scoped to `/api/v1/auth`, so page scripts can't
read it. Call the API with credentials (`fetch(..., { credentials: 'include' })`) for the cookie to be
sent.

**Client flow.** On `TOKEN_EXPIRED`, call `POST /auth/refresh` and retry. On `REFRESH_CONFLICT`
(another tab refreshed at the same moment), retry the refresh once. Any other 401 from refresh
(`UNAUTHORIZED`, `SESSION_EXPIRED`) means: go to the login page. On page load, call refresh to
restore the session; it returns the user too.

**Sessions.** Each refresh rotates the refresh token. Re-using an old one (a sign it was stolen) revokes
the whole session. A session dies after 7 days unused or 30 days after login, whichever comes first.
Logout, log out everywhere and reuse detection take effect immediately, because every authenticated
request checks its session is still active.

**Account changes.** `PATCH /auth/me` changes any of `name` (1–100), `businessName` (1–150) and
`timezone` (a canonical IANA name, validated like registration; fixed offsets are refused). Send only
what changes. Email can't be changed here: changing the sign-in address safely needs the new address
verified first. `POST /auth/password` takes `currentPassword` and `newPassword`:

- the current password is checked against the stored argon2id hash; a wrong one is a
  `400 VALIDATION_ERROR` on `body.currentPassword`, deliberately not a 401 (which clients treat as
  "session expired");
- the new password must meet the policy and differ from the current one;
- on success every **other** session is revoked at once (`revokedReason: PASSWORD_CHANGED`), since a
  password is often changed because it was exposed; the session making the change stays signed in.
  The response says how many were signed out: `{ "otherSessionsSignedOut": 2 }`;
- wrong current passwords are limited to 5 per account per 15 minutes, so a stolen but still
  signed-in session can't be used to guess the password (mistakes with the new password, such as
  one that's too short, don't count);
- the new hash and the sign-outs are written in one transaction: never a changed password with
  the old sessions still alive.

**Protections.**

- Passwords: argon2id (OWASP parameters), 15-128 characters (NIST minimum for password-only login), no forced character classes.
- Login errors don't reveal whether an email is registered (same message and timing).
- Rate limits: login 10 failures per account and 20 per IP per 15 minutes; registration 5 per IP per
  hour; refresh 60 per IP per 15 minutes; wrong current passwords 5 per account per 15 minutes;
  profile updates 30 per account per 15 minutes; everything 500 per IP per 15 minutes.
- CSRF: the cookie endpoints reject browser requests from origins not in `CORS_ORIGINS`, on top of
  `SameSite` cookies.
- Auth responses are sent with `Cache-Control: no-store`.

Settings (token lifetimes, cookie `Secure`/`SameSite`) are documented in `.env.example`. In
production the API refuses to start with insecure cookies or the example secret.

## Deployment checklist

Settings the API can't check for itself. In production it already refuses to start with insecure
cookies or the example JWT secret.

- `NODE_ENV=production`, a strong `JWT_ACCESS_SECRET` (`npm run secret`), and `DATABASE_URL`.
- `CORS_ORIGINS`: the exact frontend origin(s), e.g. `https://app.example.com` (no path).
- `TRUST_PROXY`: the number of reverse proxies in front of the API (usually `1`). Too low, and every
  client shares one rate-limit bucket; too high, and clients can fake their IP to dodge rate limits.
- Cookies: `COOKIE_SAME_SITE=lax` when the frontend and API share a site (e.g. `app.example.com` and
  `api.example.com`); `none` (HTTPS only) when they don't.
- PostgreSQL with ICU support (all major hosted providers), then `npm run db:deploy` to apply migrations.
- Decide whether `/api/v1/docs` should be public (see Known Limitations in the root README).

## Customers

All routes require an access token and only ever see the logged-in user's customers; another user's
customer id returns `404`.

| Endpoint                      | Purpose                                                    |
| ----------------------------- | ---------------------------------------------------------- |
| `GET /customers`              | List with search, filters, sorting and paging              |
| `POST /customers`             | Create                                                     |
| `GET /customers/:id`          | One customer                                               |
| `PATCH /customers/:id`        | Update only the fields sent; `null` or `""` clears a field |
| `DELETE /customers/:id`       | Move to the trash (soft delete; history is kept)           |
| `POST /customers/:id/restore` | Bring back from the trash                                  |

**Listing** (`GET /customers`):

| Parameter           | Example                | Meaning                                                                 |
| ------------------- | ---------------------- | ----------------------------------------------------------------------- |
| `q`                 | `jane doe`             | Contains-search over name, company, email, phone; every word must match |
| `status`            | `WON,LOST` or repeated | Only these pipeline stages                                              |
| `source`            | `REFERRAL`             | Only these sources                                                      |
| `email`             | `jane@acme.com`        | Exact email (any case), e.g. to check for duplicates while typing       |
| `deleted`           | `true`                 | List the trash instead of active customers                              |
| `sort` / `order`    | `name` / `asc`         | `createdAt` (default), `updatedAt`, `name`, `company`, `status`         |
| `page` / `pageSize` | `2` / `50`             | Paging; 20 per page by default, 100 max                                 |

The response is `{ data: [...], meta: { page, pageSize, total, totalPages } }`. Dates sort newest first
by default, everything else A→Z. Customers without a company sort last.

**Duplicate emails** are allowed (colleagues can share an inbox), but create, update and restore
responses then include a warning the frontend should show:

```json
"warnings": [{
  "code": "DUPLICATE_EMAIL",
  "message": "jane@acme.com is already used by another customer: Jane Doe",
  "details": { "email": "jane@acme.com", "customers": [{ "id": "…", "firstName": "Jane", "lastName": "Doe" }] }
}]
```

Deleted customers and other users' customers never trigger it. See
[`Docs/databaseDesign.md`](../Docs/databaseDesign.md) (decisions 8 and 9) for how search and sorting
are indexed.

## Contact history

Calls, emails, meetings and messages with customers. Same rules as customers: login required, only the
user's own data, and other users' records return `404`. Interactions with a customer in the trash are
hidden until the customer is restored.

| Endpoint                                      | Purpose                            |
| --------------------------------------------- | ---------------------------------- |
| `GET /customers/:customerId/contact-history`  | A customer's timeline              |
| `POST /customers/:customerId/contact-history` | Record an interaction              |
| `GET /contact-history`                        | Activity feed across all customers |
| `GET /contact-history/:id`                    | One interaction                    |
| `PATCH /contact-history/:id`                  | Update only the fields sent        |
| `DELETE /contact-history/:id`                 | Soft delete                        |

**Recording:** `type` (`CALL`, `EMAIL`, `MEETING`, `MESSAGE`, `OTHER`) and `summary` (up to 2,000
characters) are required; `outcome` (up to 1,000) is optional. `contactDate` is when the interaction
happened, as ISO 8601 with a time zone (`2026-12-10T14:30:00Z` or `…+01:00`). It defaults to now and
can't be in the future (5 minutes' leeway for clock drift); upcoming contact belongs in reminders.

**Listing:** ordered by `contactDate`, newest first (`order=asc` for oldest first). Filters: `type`
(several allowed), `from` (inclusive), `to` (exclusive), and `customerId` on the feed. Paging uses a
cursor instead of page numbers, so scrolling never repeats or skips entries when new ones are recorded:

```text
GET /contact-history?limit=20                  -> { data: [...], meta: { limit, hasMore, nextCursor } }
GET /contact-history?limit=20&cursor=<nextCursor>   (same filters and order)  ...until hasMore is false
```

See decision 10 in [`Docs/databaseDesign.md`](../Docs/databaseDesign.md) for how the cursor query is
kept fast at any depth.

## Notes

Free-text notes on a customer: standing information (preferences, key contacts, account details), kept
separate from the contact history of individual interactions. Same rules as contact history: login
required, only the user's own notes, other users' notes return `404`, and a customer's notes are hidden
while it's in the trash and come back when it's restored.

| Endpoint                            | Purpose                          |
| ----------------------------------- | -------------------------------- |
| `GET /customers/:customerId/notes`  | A customer's notes, newest first |
| `POST /customers/:customerId/notes` | Add a note                       |
| `GET /notes/:id`                    | One note                         |
| `PATCH /notes/:id`                  | Change the note's content        |
| `DELETE /notes/:id`                 | Soft delete                      |

**Content:** `content` is required, 1 to 10,000 characters, and multiline: line breaks and inner spacing
are kept, Windows line endings become `\n`, and leading/trailing blank space is trimmed.

**Edited notes:** each note has `createdAt`, `updatedAt` and `editedAt`, which is `null` until the
content is changed and then the time of the last edit. A new note's `createdAt` and `updatedAt` are set
from one clock reading (by default the database sets one and Prisma the other, a few milliseconds
apart), so "edited" is exact. Saving the same content again is a no-op and doesn't mark the note edited;
deleting doesn't touch `updatedAt`.

**Listing:** newest first (`createdAt`, then `id`), cursor-paged like contact history: `limit` (1–100,
default 20) and `cursor` from `meta.nextCursor`.

## Reminders

Follow-up reminders on customers: what to do, and when it's due. Same rules as notes: login required,
only the user's own reminders (others return `404`), and a customer's reminders are hidden while it's in
the trash and come back when it's restored.

| Endpoint                                | Purpose                                                 |
| --------------------------------------- | ------------------------------------------------------- |
| `GET /reminders?view=&customerId=`      | Reminders in a view, across customers or for one        |
| `GET /reminders/counts?customerId=`     | How many are overdue, due today, upcoming and completed |
| `POST /customers/:customerId/reminders` | Add a reminder                                          |
| `GET /reminders/:id`                    | One reminder                                            |
| `PATCH /reminders/:id`                  | Change the title or due date, or complete / reopen it   |
| `DELETE /reminders/:id`                 | Soft delete                                             |

**Adding:** `title` (1–200 characters) and `dueDate` (ISO 8601 with a time zone, between 1900 and 2200)
are required. A past due date is allowed (something already overdue). New reminders are open.

**Views** (`view`, default `open`), worked out in the account's time zone (`user.timezone`), so "today"
means the user's today wherever the server runs:

| View        | Which                                             | Order                   |
| ----------- | ------------------------------------------------- | ----------------------- |
| `open`      | Not completed                                     | Soonest due first       |
| `overdue`   | Open and due before now (including earlier today) | Soonest due first       |
| `today`     | Open and due between now and the end of today     | Soonest due first       |
| `upcoming`  | Open and due after today                          | Soonest due first       |
| `completed` | Completed                                         | Most recently due first |
| `all`       | Everything                                        | Soonest due first       |

The end of today is the next local midnight, computed by Postgres
(`date_trunc('day', now AT TIME ZONE tz) + 1 day`), so daylight-saving changes are handled. Lists are
cursor-paged by (`dueDate`, `id`) like contact history (`limit` 1–100, default 20). `counts` returns
`{ overdue, today, upcoming, open, completed }` (`open` = the first three).

**Completing:** `PATCH { "completed": true }` completes, `false` reopens. The model has no completion
timestamp, so completed reminders are ordered by due date.

## Dashboard

Read-only statistics for the logged-in user. Customers in the trash, deleted interactions and
interactions with customers in the trash are excluded everywhere.

| Endpoint                                                 | Contents                                                                                                                                                                                                                                    |
| -------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `GET /dashboard/customers?period=`                       | Totals (customers, open pipeline, won, lost, win rate), new customers vs the previous period, new customers over time, breakdowns by status (pipeline order) and source (largest first)                                                     |
| `GET /dashboard/contact-history?period=&staleAfterDays=` | Interactions vs the previous period, distinct customers contacted, interactions over time, breakdown by type, top 5 most contacted, and open-pipeline customers with no contact for `staleAfterDays` (default 30; top 5 plus a total count) |
| `GET /dashboard/activity?limit=`                         | Interactions and newly added customers, merged newest first (default 10, max 50)                                                                                                                                                            |

**Periods** (`period`, default `30d`): `7d` and `30d` (daily buckets), `12w` (weekly, Monday start) and
`12m` (monthly). Each includes the current day, week or month so far, and "previous" is the same length
immediately before. Boundaries and buckets use the user's `timezone`, so an interaction at 23:30 in
London counts on the London date. `period` in the response gives the exact `from`, `to` and
`previousFrom`.

**Charts:** series (`newCustomersOverTime`, `overTime`) contain one entry per bucket, oldest first, with
`bucket` as the local start date (`YYYY-MM-DD`) and empty buckets as `0`, ready to plot. Ratios
(`share`, `winRate`, `change`) are 0-1 with 3 decimals; `winRate` and `change` are `null` when undefined
(no closed deals, or nothing in the previous period).

See decision 11 in [`Docs/databaseDesign.md`](../Docs/databaseDesign.md) for how the statistics are
computed and their measured cost.

## Browser tests

`npm test` exercises the API over HTTP, but it can't show what a **browser** does with cookies,
CORS and redirects. `tests/browser` fills that gap: Playwright drives Chromium, Firefox and WebKit
against the real API to check the auth flow end to end. They aren't part of `npm run check` (they take
about five minutes), but **CI runs them on every change** once the other checks pass. Run them locally
when you change anything around auth, cookies, CORS or security headers.

### Running them

```bash
npm run test:browser:install   # once: downloads the three browsers (a few hundred MB, shared per machine)
npm run db:up                  # the tests use the crm_test database
npm run test:browser           # ~5 minutes; ~1 of that is a deliberate wait for a token to expire
```

Handy variations (anything after `--` goes to Playwright):

```bash
npm run test:browser -- --project=chromium        # one browser only
npm run test:browser -- -g "CSRF"                 # tests whose name matches
npm run test:browser -- --headed                  # watch the browsers work
npx playwright show-trace test-results/browser/<test-folder>/trace.zip   # debug a failure
```

Don't run `npm test` at the same time: both suites wipe and reuse the `crm_test` database.

### How it works

The Playwright config starts four servers:

| Server                    | Origin                  | Role                                                                    |
| ------------------------- | ----------------------- | ----------------------------------------------------------------------- |
| The API (`src/server.ts`) | `http://localhost:5055` | Real API on `crm_test`, access tokens shortened to 60s                  |
| `pages/harness.html`      | `http://localhost:5199` | Stands in for the frontend; the only origin in `CORS_ORIGINS`           |
| `pages/attacker.html`     | `http://localhost:7001` | Malicious page on the **same site** (the browser sends the cookie)      |
| `pages/attacker.html`     | `http://127.0.0.1:7002` | Malicious page on a **different site** (SameSite keeps the cookie back) |

The harness behaves like the future frontend: it keeps the access token in memory, calls the API with
`credentials: 'include'`, and refreshes and retries on `TOKEN_EXPIRED`. Its `authedGet` function is a
reference for the frontend's API client. Ports are fixed in `tests/browser/setup.ts` (and in the two
HTML pages); 5199 is used instead of 5173 so the tests never clash with the Vite dev server.

### What they check

- The refresh cookie is `HttpOnly`, `SameSite=Lax`, scoped to `/api/v1/auth`, expires in 7 days,
  is invisible to page scripts, and is only sent to auth routes.
- Access tokens authenticate as the right user; refresh rotates the cookie; a page reload restores
  the session; an expired access token is refreshed transparently.
- Two tabs refreshing at the same moment don't log the user out.
- Replaying a stolen, already-rotated refresh token revokes the session and logs the browser out.
- Logout clears the cookie and ends the session.
- Pages on other origins can't read API responses; a same-site page that _does_ get the cookie sent
  (fetch and hidden-form CSRF) is rejected by the Origin check, confirmed against the database; a
  cross-site page doesn't get the cookie at all.
- The Swagger docs page renders under the Content Security Policy.

### Known limitation: SameSite support differs between WebKit builds

Playwright's WebKit build for Windows uses a different network stack from Safari on macOS/iOS and
**ignores SameSite**; it also crashes on cross-site form navigations, so on Windows the cross-site
attack uses `fetch` instead. Chromium and Firefox must enforce SameSite. For WebKit, support is detected
from the stored cookie: if it's missing, the SameSite assertions are recorded as a "known gap"
annotation instead of failing. Everything the API itself is responsible for is asserted in every
browser: it sends `SameSite=Lax`, and the Origin check blocks every cross-origin attack, which is
exactly what it exists for when a browser doesn't enforce SameSite.

WebKit on Linux and macOS enforces SameSite, but Playwright's WebKit driver fails an internal assertion
when a cross-site form POST navigates the whole tab to the API: the cross-site hop and the API's
`Cross-Origin-Opener-Policy` header each start a process swap, and the second begins before the first
has committed. There the cross-site form is submitted into an iframe instead. SameSite=Lax withholds the
cookie from a cross-site POST in a frame just the same, so the check on the wire is unchanged; the
API's 403 is read from the response because the frame isn't allowed to render it.

### Adding browser tests

Add specs as `tests/browser/*.spec.ts`. Code inside `page.evaluate` runs in the browser and can call
`window.app` (harness) or `window.attack` (attacker page); extend those pages and their types in the
spec when you need new calls. Use `dbScalar` from `setup.ts` to confirm effects on the server.

See [`Docs/databaseDesign.md`](../Docs/databaseDesign.md) for the database design.
