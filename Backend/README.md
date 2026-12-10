# CRM Backend

REST API for the CRM: Node.js, Express 5, TypeScript, Prisma 7, PostgreSQL 18.

## Getting started

Requirements: Node.js 22.12+ (24 recommended) and Docker Desktop.

```bash
cd Backend
cp .env.example .env      # local settings; defaults work out of the box
npm install               # also generates the Prisma client
npm run db:up             # start Postgres in Docker (host port 5433)
npm run db:deploy         # apply migrations
npm run db:seed           # optional: demo account demo@example.com / DemoPassword123!
npm run dev               # http://localhost:5000/api/v1/health
```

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
  middleware/          Error handler, rate limiting (auth middleware comes next)
  errors/AppError.ts   Client-safe errors with stable error codes
  modules/<feature>/   One folder per feature:
    *.routes.ts        URL + middleware wiring
    *.controller.ts    HTTP only: validated input in, response out
    *.service.ts       Business rules
    *.repository.ts    The only layer that touches Prisma; every function takes userId
    *.schemas.ts       Zod request schemas (types are inferred from these)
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

See [`Docs/databaseDesign.md`](../Docs/databaseDesign.md) for the database design.
