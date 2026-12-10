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

| Script                        | What it does                                                 |
| ----------------------------- | ------------------------------------------------------------ |
| `npm run dev`                 | Start the API with reload on change                          |
| `npm run build` / `npm start` | Compile to `dist/` / run the compiled build                  |
| `npm test`                    | Run all tests (needs the Docker database running)            |
| `npm run test:coverage`       | Tests with a coverage report in `coverage/`                  |
| `npm run check`               | Type-check, lint, format check and tests: run before pushing |
| `npm run lint` / `format`     | ESLint / Prettier (`lint:fix`, `format` fix issues)          |
| `npm run db:migrate`          | Create and apply a migration after editing `schema.prisma`   |
| `npm run db:reset`            | Drop the dev database, re-run all migrations and the seed    |
| `npm run db:studio`           | Browse the data in Prisma Studio                             |
| `npm run db:down`             | Stop the database (data is kept)                             |
| `npm run secret`              | Generate a random value for `JWT_ACCESS_SECRET`              |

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
tests/                 unit/ and integration/ (supertest against the real test database)
```

## API conventions

- Base path: `/api/v1`.
- Success: `{ "data": ..., "meta"?: {...}, "warnings"?: [...] }`.
- Error: `{ "error": { "code": "VALIDATION_ERROR", "message": "...", "details"?: [...], "requestId": "..." } }`.
  `code` is stable and meant for clients to branch on; `requestId` matches the `X-Request-Id` header
  and the server logs.
- Validation: request params, query and body are validated with Zod. Unknown fields are dropped.
- Ownership: records belonging to another user return `404`, never `403`, so ids can't be probed.

## Authentication

| Endpoint                           | Auth           | Purpose                                     |
| ---------------------------------- | -------------- | ------------------------------------------- |
| `POST /auth/register`              | —              | Create an account (logs in)                 |
| `POST /auth/login`                 | —              | Log in                                      |
| `POST /auth/refresh`               | refresh cookie | New access token; rotates the refresh token |
| `POST /auth/logout`                | refresh cookie | End this session                            |
| `POST /auth/logout-all`            | access token   | End every session                           |
| `GET /auth/me`                     | access token   | The logged-in user                          |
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

**Protections.**

- Passwords: argon2id (OWASP parameters), 15-128 characters (NIST minimum for password-only login), no forced character classes.
- Login errors don't reveal whether an email is registered (same message and timing).
- Rate limits: login 10 failures per account and 20 per IP per 15 minutes; registration 5 per IP per
  hour; refresh 60 per IP per 15 minutes; everything 500 per IP per 15 minutes.
- CSRF: the cookie endpoints reject browser requests from origins not in `CORS_ORIGINS`, on top of
  `SameSite` cookies.
- Auth responses are sent with `Cache-Control: no-store`.

Settings (token lifetimes, cookie `Secure`/`SameSite`) are documented in `.env.example`. In
production the API refuses to start with insecure cookies or the example secret.

See [`Docs/databaseDesign.md`](../Docs/databaseDesign.md) for the database design.
