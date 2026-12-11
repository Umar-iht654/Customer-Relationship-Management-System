# KithbookCRM

The simple CRM for small businesses: customer relationships, without the clutter.

A full-stack CRM web application designed to help small businesses manage customers, track contact history, schedule follow-up reminders, record notes and monitor sales pipeline activity from one dashboard.

This project is being developed as a portfolio project to demonstrate practical full-stack development, database design, authentication, CRUD operations and business-focused software engineering.

---

## Overview

Small businesses often manage customer details, conversations and follow-ups using spreadsheets, notes or scattered messages. This can make it easy to lose track of leads, forget follow-ups and miss potential sales.

This CRM system provides a central place to manage customer relationships. Users can add customers, record interactions, create notes, schedule reminders and update each customer’s sales/status stage.

---

## Key Features

Built:

* **Customer management** — add, edit, search, filter and sort customers; move them to a trash and restore them; duplicate-email warnings.
* **Customer profiles** — details, contact links, pipeline stage, notes and the full contact history in one place.
* **Contact history** — record, edit and delete calls, emails, meetings and messages on a timeline filtered by type and date.
* **Notes** — keep important information about a customer (preferences, key contacts, account details) on their profile, separate from the contact history; add, edit and delete multiline notes, with creation dates and an "edited" marker.
* **Follow-up reminders** — schedule follow-ups on customers; a Reminders page with overdue, due-today, upcoming and completed views (in your own time zone), a due count in the navigation, and each customer's reminders on their profile; add, edit, complete (with undo) and delete them.
* **Sales pipeline stages** — move customers through New Lead, Contacted, Interested, Proposal Sent, Won and Lost from the list or their profile.
* **Pipeline board** — a Kanban view of the six stages: drag customer cards between columns (with a mouse, touch or the keyboard, or a card's menu) to change their stage, with undo; columns show live counts and can be collapsed, and the board can be searched and filtered by source.
* **Dashboard** — customer totals, win rate, open pipeline, new customers and interactions over time, stage and source breakdowns, customers needing follow-up, and recent activity.
* **Authentication** — sign up, log in, sessions on several devices, and signing out one or all of them; every user sees only their own data.

---

## Tech Stack

| Area           | Technology                                                    |
| -------------- | ------------------------------------------------------------- |
| Frontend       | React 19, TypeScript, Vite, Tailwind CSS                      |
| Data fetching  | TanStack Query, typed API client generated from OpenAPI       |
| Routing        | React Router                                                  |
| Backend        | Node.js, Express 5, TypeScript                                |
| Database       | PostgreSQL 18 (Docker for local development)                  |
| ORM            | Prisma 7                                                      |
| Validation     | Zod                                                           |
| Authentication | JWT access tokens, rotating refresh tokens, argon2id hashing  |
| Logging        | pino (structured JSON logs with request IDs)                  |
| Testing        | Vitest, Supertest (integration tests against a real database) |
| Frontend tests | Vitest, Testing Library, MSW (mock API)                       |
| CI             | GitHub Actions                                                |
| Charts         | Recharts                                                      |
| API            | REST API (`/api/v1`)                                          |
| Tools          | GitHub, VS Code, npm, Docker                                  |

---

## Pages

* ✅ Log in and sign up
* ✅ Dashboard
* ✅ Customers (with the trash, and add/edit forms)
* ✅ Customer profile, with contact history, notes and reminders
* ✅ Reminders
* ✅ Settings (account details and active sessions)
* ✅ Pipeline board

---

## Database Models

* `User` — stores account and login details.
* `Session` — stores refresh-token sessions so logins can be rotated and revoked.
* `Customer` — stores customer information and current pipeline status.
* `Note` — stores notes linked to customers.
* `ContactHistory` — stores previous customer interactions.
* `Reminder` — stores follow-up tasks and due dates.

Every record belongs to a user, and the database itself prevents records from being linked across accounts. Deleted customers and their history are soft-deleted so they can be recovered. The full field reference, indexes and design decisions are in [`Docs/databaseDesign.md`](Docs/databaseDesign.md).

---

## Project Structure

```
Backend/    REST API (TypeScript, Express, Prisma) — see Backend/README.md
Frontend/   React app (TypeScript, Vite, Tailwind CSS) — see Frontend/README.md
Docs/       Project plan and database design
.github/    CI workflows
```

---

## Getting Started

### Backend

Requirements: Node.js 22.12+ (24 recommended) and Docker Desktop.

```bash
cd Backend
cp .env.example .env
npm install
npm run db:up        # start PostgreSQL in Docker
npm run db:deploy    # apply database migrations
npm run db:seed      # optional demo data (demo@example.com / DemoPassword123!)
npm run dev          # API on http://localhost:5000/api/v1
```

Interactive API documentation is served at http://localhost:5000/api/v1/docs while the API is running.

Optional real-browser tests of the login and cookie flow (Chromium, Firefox, WebKit) run with `npm run test:browser`; see the Browser tests section of the backend README.

Run `npm run check` before pushing (type-check, lint, formatting and tests). The full script list and API conventions are in [`Backend/README.md`](Backend/README.md).

### Frontend

Requirements: Node.js 22.22+ (24 recommended), with the backend running.

```bash
cd Frontend
npm install
npm run dev          # app on http://localhost:5173
```

API types are generated from the backend's OpenAPI document: run `npm run api:generate` in `Frontend/` after changing the API. Run `npm run check` before pushing. Scripts, structure and conventions are in [`Frontend/README.md`](Frontend/README.md).

---

## Continuous Integration and Dependency Updates

Two GitHub Actions workflows run on pull requests and pushes to `main`:

| Workflow | Runs when | Checks |
| -------- | --------- | ------ |
| **Backend CI** | `Backend/**` changes | On Node 22 and 24: type-check, lint, formatting, Prisma schema and migrations (applied to an empty database, plus a check for schema changes without a migration), the seed, unit and integration tests with coverage, the build and `npm audit`. Then the auth and cookie tests in Chromium, Firefox and WebKit |
| **Frontend CI** | `Frontend/**` changes, and backend source or dependency changes (they can change the OpenAPI document the frontend's types come from) | On Node 22 and 24: the API types match the backend, type-check, lint, formatting, tests with coverage, the build and `npm audit` |

**Dependabot** opens weekly pull requests, each checked by these workflows:

- **npm (both projects):** minor and patch updates only, grouped into one PR per project.
  - **No majors:** they can drop Node versions, change APIs or need peers to move in step, so they're upgraded by hand, one at a time (`npm outdated` lists them).
  - **No TypeScript minors:** TypeScript's minor releases can break the build, and `typescript-eslint` supports only a fixed range.
  - **No Prisma:** it's pinned and upgraded deliberately.
- **GitHub Actions:** workflows use major tags (`@v7`), so new majors are the only updates. They're allowed, grouped into one PR, and CI runs the changed workflows before merge.

**Keep npm current** (`npm install -g npm@latest`). npm 11.6 writes lock files that omit an optional peer entry, which newer npm and npm 10 reject in `npm ci`. CI uses the npm bundled with each Node version, so it catches this.

## Development Plan

1. ✅ Set up the React frontend and Express backend.
2. ✅ Design the PostgreSQL database using Prisma.
   * ✅ Backend foundation: TypeScript, validation, error handling, logging, security middleware, automated tests and CI.
3. ✅ Build user registration, login and protected routes (with refresh-token rotation, reuse detection, session management and rate limiting).
4. ✅ Implement customer CRUD functionality (search, filtering, sorting, paging, soft delete with restore, duplicate-email warnings).
5. ✅ Add customer profiles, notes and contact history.
   * ✅ Contact history: record, view, update and soft-delete interactions; timeline and activity feed with type/date filters, chronological ordering and cursor paging.
   * ✅ Customer profiles: details, inline editing and stage changes, and a filterable contact-history timeline (record, edit and delete interactions).
   * ✅ Notes: add, edit and delete multiline notes on a customer's profile, newest first with cursor paging, creation dates and an "edited" marker; separate from contact history.
6. Add follow-up reminders and pipeline status updates.
   * ✅ Pipeline stage changes from the customer list and profile.
   * ✅ Reminders: create, edit, complete/reopen and soft-delete follow-ups; overdue / today / upcoming / completed views in the account time zone, counts, a Reminders page and a profile panel.
   * ✅ Pipeline board: a Kanban page with draggable customer cards (mouse, touch and keyboard) that change stage through the existing API, with optimistic moves, undo and rollback on failure.
7. ✅ Build the dashboard with CRM statistics (customer totals and win rate, status and source breakdowns, new-customer and interaction trends in the user's time zone, most-contacted customers, customers needing follow-up, recent activity). Reminder metrics follow with the reminders feature.
8. ✅ Build the frontend: TypeScript React app with a typed API client generated from the OpenAPI document, responsive layout, dashboard, customer management, profiles and contact history, sign up and log in, and settings.
9. Deploy the project.

---

## Minimum Viable Product

This project is currently being developed.

The MVP will include authentication, customer management, customer profiles, notes, contact history, follow-up reminders, a sales pipeline and an admin dashboard.

---

## Known Limitations and Future Improvements

A living list, kept up to date as the project develops. Most limitations are deliberate trade-offs for the current scale rather than bugs; each one notes what it affects and what would fix it. When an item is resolved, it is removed from this list and the fix is described in the commit message.

### Known limitations

#### Authentication and sessions

| Limitation | Impact | Possible fix |
| ---------- | ------ | ------------ |
| No password reset, password change or email verification | A user who forgets their password is locked out; anyone can register with an email they don't own | Email-based reset and verification flows; changing a password should revoke all other sessions |
| Registration reveals whether an email already has an account (`409`) | Lets someone check if a given email is registered (rate-limited to 5 sign-ups per hour per IP) | Respond identically either way and send an email instead (needs email verification) |
| The per-account login limit can be used to lock a user out | Ten deliberate wrong passwords block that account's logins for up to 15 minutes | Add CAPTCHA or progressive delays instead of a hard block; MFA reduces the need for strict limits |
| Rate-limit counters are stored in memory | Counters reset on restart and are not shared between multiple API instances | Shared store (e.g. Redis) before scaling beyond one instance |
| No multi-factor authentication | Password is the only factor | TOTP or passkeys |
| A replayed refresh token within 10 seconds of rotation is treated as two tabs racing, not theft | A thief who replays within that window gets a `409` instead of triggering session revocation (they still receive no tokens) | Accept as-is, or shorten the window |
| Expired sessions are only cleaned up when that user logs in again | Sessions and rotated refresh tokens of inactive users accumulate in the database | Scheduled cleanup job |
| No cap on concurrent sessions per user | Unbounded session rows per account | Limit active sessions and revoke the oldest |
| Every authenticated request checks the session in the database | One extra (indexed, primary-key) query per request, in exchange for instant logout and revocation | Short-lived cache if it ever shows up in profiling |
| Single HS256 signing secret with no key rotation | Rotating `JWT_ACCESS_SECRET` logs everyone out | Key IDs (`kid`) with overlapping keys, or asymmetric keys |
| The refresh cookie has no `__Secure-` name prefix | On HTTPS, a compromised sibling subdomain or plain-HTTP page could overwrite (not read) the cookie | Use the `__Secure-` prefix when `COOKIE_SECURE` is on |
| Rate limits depend on `TRUST_PROXY` being set correctly | Set too low behind a proxy, all clients share one rate-limit bucket; set too high, clients can fake their IP to dodge limits | Covered by the deployment checklist in `Backend/README.md`; verify after deploying |
| Clients can supply their own `X-Request-Id` | A client can choose the id its requests are logged under (only safe characters are accepted) | Prefix or replace client ids if log correlation must be trusted |

#### Customers

| Limitation | Impact | Possible fix |
| ---------- | ------ | ------------ |
| Phone search matches the text as typed | Searching `07700900123` doesn't find `+44 7700 900123` | Store a normalised digits-only phone column and search that too |
| Search terms shorter than 3 characters can't use the trigram indexes | Very short searches scan all of that user's customers (still fast at small-business scale) | Accept, or require 3+ characters in the UI |
| Search slows down after a large bulk import until autovacuum runs | About 2× slower searches for a while after importing many customers | Run `VACUUM` after imports (relevant once CSV import exists) |
| Search results follow the chosen sort, not relevance | The best match isn't necessarily first | Rank by trigram similarity when a search term is given |
| Duplicate detection only compares exact email addresses | The same person entered twice with a different or missing email isn't flagged | Fuzzy matching on name, phone and company |
| The trash can't be emptied and deleted customers are never purged | Deleted customers stay in the database indefinitely; no way to permanently erase one person's data (GDPR right to erasure) | Permanent delete from the trash, plus automatic purge after N days |
| Pipeline status changes aren't recorded | No history of when a customer moved between stages: the dashboard's win rate and pipeline counts are a snapshot of now, so "won this month", conversion over a period and time-in-stage can't be reported, and status changes don't appear in recent activity | A status history table written on every status change |
| Customer list uses offset (page-number) paging | Deep pages get slower, and customers added while paging can shift results between pages | Cursor paging, as contact history already uses, if the list becomes infinite-scroll |
| Concurrent edits: last write wins | Two people editing the same customer can overwrite each other's changes silently | Optimistic concurrency with `updatedAt` or an `ETag` |

#### Contact history

| Limitation | Impact | Possible fix |
| ---------- | ------ | ------------ |
| Deleted interactions can't be listed or restored | A mistakenly deleted interaction can only be recovered from the database | Restore endpoint and a `deleted=true` filter, as customers have |
| No text search within interactions | Can't find "the call where they mentioned pricing" | Contains-search on summary and outcome (with trigram indexes if needed at scale) |
| Cursor paging returns no total count | The UI can show "load more" but not "page 3 of 12" or "47 interactions" | Separate count endpoint, or a `total` on the first page only |
| Recording an interaction doesn't update the customer | A `NEW_LEAD` stays `NEW_LEAD` after the first call, and the customer list has no "last contacted" column | Optionally advance the status and keep a `lastContactedAt` on the customer |
| `contactDate` must include a time and time zone | A date-only value (`2026-12-10`) is rejected; the frontend must send a full timestamp | Accept date-only and interpret it in the user's `timezone` |
| Interactions of customers in the trash are hidden everywhere | They don't count anywhere (including future dashboard stats) until the customer is restored | Intended; revisit if reporting needs them |

#### Data, infrastructure and operations

| Limitation | Impact | Possible fix |
| ---------- | ------ | ------------ |
| Data is owned per user; there are no teams or workspaces | Staff at the same business can't share customers | Add an Organisation model and move ownership to it (a significant migration: best done before real users exist) |
| Name and company sorting requires ICU support in PostgreSQL (`und-x-icu`) | Migrations fail on a PostgreSQL build without ICU (all major hosted providers include it) | Check this when choosing a host |
| No deployment or continuous delivery yet | CI checks every change, but nothing is deployed automatically | Choose a host and add a deploy job |
| No monitoring, metrics or log aggregation | Logs are structured JSON but only go to stdout | Ship logs to a log service; add health-check alerts and basic metrics |
| Major dependency upgrades aren't automated | Dependabot only proposes minor and patch npm updates (TypeScript not even minors), so majors pile up until someone upgrades them by hand | Review `npm outdated` in each project regularly and upgrade one major at a time; CI's `npm audit` flags vulnerable versions meanwhile |
| API docs (`/api/v1/docs`) are public in every environment | Anyone can read the API description (it contains no secrets or data) | Decide whether to disable or protect them in production |
| `User.timezone` can only be set at registration | There's no endpoint to change it, so a user who moves (or picked the wrong zone) gets dashboard buckets in the wrong time zone | A profile-update endpoint |
| Time zone names must exist in both Node and PostgreSQL | Registration only accepts canonical IANA names (fixed offsets like `+05:00` are rejected because PostgreSQL reads them with the sign reversed), and all 418 of Node's names exist in PostgreSQL 18 today. If Node's time zone data gets ahead of the database's, a brand-new zone could make that user's dashboard fail | Validate against `pg_timezone_names` at registration, or keep the database's time zone data updated |

#### Dashboard

| Limitation | Impact | Possible fix |
| ---------- | ------ | ------------ |
| Computed live on every request | Fast at small-business scale (under ~40 ms per query for an account with 100k interactions), but cost grows with account size and every page load recomputes | Short-lived caching, or pre-aggregated daily counts |
| Comparisons use a partial current period | `30d` includes today so far but compares with 30 complete days, which slightly understates current activity early in the day | Compare like-for-like (same time of day), or mark the current bucket as partial in the UI |
| No reminder metrics | Overdue and upcoming follow-ups aren't on the dashboard (they're on the Reminders page and in the navigation badge) | Add a reminders card using `GET /reminders/counts` |
| "Needs follow-up" ignores plans | A customer with an upcoming reminder still appears as gone quiet | Exclude customers with an open reminder |
| Recent activity only covers interactions and new customers | Edits, status changes, deletions and restores don't appear | An activity log (and status history, above) |

#### Reminders

| Limitation | Impact | Possible fix |
| ---------- | ------ | ------------ |
| No completion time | Completed reminders are ordered by due date, not when they were done | Add a `completedAt` column |
| No repeats | A recurring follow-up has to be re-added each time | A recurrence rule, creating the next reminder on completion |

#### Frontend

| Limitation | Impact | Possible fix |
| ---------- | ------ | ------------ |
| Account details can't be changed in the app | Settings shows name, business, email and time zone read-only, because the API has no endpoint to update them | Profile and password-change endpoints, then edit forms in Settings |
| The account time zone is detected once, at sign-up | It comes from the browser (or UTC if the browser's zone isn't recognised) and can't be changed afterwards (see `User.timezone` above) | A time zone setting, with the profile endpoint |
| The customer list filters one stage and one source at a time | The API accepts several of each, but the list's dropdowns pick one | Multi-select filters, like the timeline's type chips |
| Deleting an interaction is permanent in the app | There's no trash for interactions (see Contact history), so the confirmation says it can't be undone and no Undo is offered | Use the restore endpoint once it exists, and offer Undo as customers do |
| Logging back in returns to the page you logged out from | After logging out on Settings, the next login opens Settings rather than the dashboard | Don't remember the page on an explicit logout, only when a session expires |
| Signed-out page loads log one `401` in the browser console | On load the app asks to refresh the session; with no cookie the API answers `401`, which browsers log. Harmless, but looks like an error | A non-secret "has session" cookie to skip the call (needs a backend change) |
| The pipeline board has no manual order within a stage | Cards are ordered by most recently updated; dragging changes a customer's stage, not their position in the column | A position column (fractional ranking) if hand-arranging deals is needed |
| No dark mode or translations | Light theme only; text is English, though dates and numbers follow the browser's locale | Theme tokens are already in `src/index.css`; add a dark set and an i18n library |

#### Testing

| Limitation | Impact | Possible fix |
| ---------- | ------ | ------------ |
| SameSite enforcement in real Safari hasn't been verified | Locally (Windows) Playwright's WebKit ignores SameSite; CI runs WebKit on Linux, which is still not Safari. The Origin check blocks cross-site requests either way | Run the browser tests on macOS (e.g. a `macos-latest` CI job) |
| The React app isn't tested in a real browser in CI | Frontend tests run in jsdom with a mocked API; the Playwright tests exercise the API's auth and cookie handling through a test page, not the React app. Real-browser checks of the app have been manual | Playwright end-to-end tests of the React app against the real API |
| Locally, the integration tests and browser tests share the `crm_test` database | They can't run at the same time on one machine (CI runs them in separate jobs with separate databases) | Give the browser tests their own database |

### Future improvements

#### Next on the roadmap

See the [Development Plan](#development-plan): reminder metrics on the dashboard; account management (profile, password and time zone changes); and deployment.

#### Product ideas

* Email and push notifications for reminders: a scheduled job that notifies users when a follow-up falls due
* Calendar view
* CSV import/export
* Advanced analytics
* Dark mode
* AI-generated follow-up suggestions
* Demo account for recruiters

---

## Goal

The goal of this project is to build a realistic, deployable full-stack CRM application that demonstrates real-world software engineering skills, including frontend development, backend API design, authentication, relational databases and dashboard development.
