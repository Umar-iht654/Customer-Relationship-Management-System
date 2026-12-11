# Database Design

PostgreSQL 18, managed with Prisma 7. The source of truth is
[`Backend/prisma/schema.prisma`](../Backend/prisma/schema.prisma); this document explains _why_ it looks
the way it does.

## Entity overview

```
User ─┬─< Session ─< RefreshToken        (logins and their rotating refresh tokens)
      └─< Customer ─┬─< ContactHistory
                    ├─< Note
                    └─< Reminder
```

Every business row carries the owning `userId`. Child rows (`ContactHistory`, `Note`, `Reminder`) carry
both `userId` and `customerId`.

| Model            | Purpose                                                   |
| ---------------- | --------------------------------------------------------- |
| `User`           | Account, login details, business name, time zone          |
| `Session`        | One login on one device (absolute expiry, revocation)     |
| `RefreshToken`   | Every refresh token issued in a session (rotation, reuse) |
| `Customer`       | A lead or client, with pipeline `status` and `source`     |
| `ContactHistory` | A logged interaction (call, email, meeting, message, ...) |
| `Note`           | Free-text note on a customer                              |
| `Reminder`       | Follow-up task with a due date                            |

## Fields

All `id` columns are UUIDv7 (`uuid`), all timestamps are `timestamptz`. `?` marks an optional field.

### User

Stores account information.

| Field          | Type         | Notes                                    |
| -------------- | ------------ | ---------------------------------------- |
| `id`           | uuid         | Primary key                              |
| `name`         | varchar(100) |                                          |
| `businessName` | varchar(150) |                                          |
| `email`        | varchar(254) | Unique, always lower case                |
| `passwordHash` | text         | argon2id hash, never returned by the API |
| `timezone`     | varchar(64)  | IANA name, default `UTC`                 |
| `createdAt`    | timestamptz  |                                          |
| `updatedAt`    | timestamptz  |                                          |

### Session

One login on one device (see [decision 6](#6-sessions-and-refresh-tokens)).

| Field           | Type                     | Notes                                                                  |
| --------------- | ------------------------ | ---------------------------------------------------------------------- |
| `id`            | uuid                     | Primary key; carried in access tokens as `sid`                         |
| `userId`        | uuid                     | → `User`, cascade delete                                               |
| `expiresAt`     | timestamptz              | Absolute end of the session (login + 30 days), however often refreshed |
| `lastUsedAt`    | timestamptz              | Updated on every refresh                                               |
| `revokedAt`     | timestamptz?             | Set when the session is ended early                                    |
| `revokedReason` | SessionRevocationReason? | `LOGOUT`, `LOGOUT_ALL`, `REVOKED_BY_USER`, `REFRESH_TOKEN_REUSE`, `PASSWORD_CHANGED` |
| `userAgent`     | varchar(512)?            | For the "active sessions" list                                         |
| `ipAddress`     | varchar(45)?             | IPv4 or IPv6                                                           |
| `createdAt`     | timestamptz              | Login time                                                             |

### RefreshToken

Every refresh token issued within a session.

| Field       | Type         | Notes                                                                  |
| ----------- | ------------ | ---------------------------------------------------------------------- |
| `id`        | uuid         | Primary key                                                            |
| `sessionId` | uuid         | → `Session`, cascade delete                                            |
| `tokenHash` | char(64)     | Unique SHA-256 of the token; the raw token is never stored             |
| `expiresAt` | timestamptz  | Idle timeout: issue time + 7 days, capped at the session's `expiresAt` |
| `rotatedAt` | timestamptz? | Set when exchanged for a new token; presenting it again is reuse       |
| `createdAt` | timestamptz  |                                                                        |

### Customer

Stores customer information and current pipeline status.

| Field       | Type           | Notes                                                                              |
| ----------- | -------------- | ---------------------------------------------------------------------------------- |
| `id`        | uuid           | Primary key                                                                        |
| `userId`    | uuid           | Owner → `User`, cascade delete                                                     |
| `firstName` | varchar(100)   | ICU collation `und-x-icu` (see decision 8)                                         |
| `lastName`  | varchar(100)   | ICU collation `und-x-icu`                                                          |
| `email`     | varchar(254)?  | Lower case; duplicates allowed (API warns)                                         |
| `phone`     | varchar(50)?   |                                                                                    |
| `company`   | varchar(150)?  | ICU collation `und-x-icu`                                                          |
| `status`    | CustomerStatus | `NEW_LEAD` (default), `CONTACTED`, `INTERESTED`, `PROPOSAL_SENT`, `WON`, `LOST`    |
| `source`    | CustomerSource | `WEBSITE`, `REFERRAL`, `INSTAGRAM`, `EMAIL`, `PHONE`, `WALK_IN`, `OTHER` (default) |
| `createdAt` | timestamptz    |                                                                                    |
| `updatedAt` | timestamptz    |                                                                                    |
| `deletedAt` | timestamptz?   | Soft delete                                                                        |

### ContactHistory

Stores customer interactions.

| Field         | Type         | Notes                                                  |
| ------------- | ------------ | ------------------------------------------------------ |
| `id`          | uuid         | Primary key                                            |
| `userId`      | uuid         | Owner → `User`                                         |
| `customerId`  | uuid         | (`customerId`, `userId`) → `Customer`, cascade delete  |
| `type`        | ContactType  | `CALL`, `EMAIL`, `MEETING`, `MESSAGE`, `OTHER`         |
| `summary`     | text         | What was discussed                                     |
| `outcome`     | text?        | Result of the interaction                              |
| `contactDate` | timestamptz  | When the interaction happened (not when it was logged) |
| `createdAt`   | timestamptz  |                                                        |
| `updatedAt`   | timestamptz  |                                                        |
| `deletedAt`   | timestamptz? | Soft delete                                            |

### Note

Stores notes linked to customers.

| Field        | Type         | Notes                                                 |
| ------------ | ------------ | ----------------------------------------------------- |
| `id`         | uuid         | Primary key                                           |
| `userId`     | uuid         | Owner → `User`                                        |
| `customerId` | uuid         | (`customerId`, `userId`) → `Customer`, cascade delete |
| `content`    | text         |                                                       |
| `createdAt`  | timestamptz  |                                                       |
| `updatedAt`  | timestamptz  |                                                       |
| `deletedAt`  | timestamptz? | Soft delete                                           |

Whether a note has been edited is derived, with no extra column: the API reports `editedAt =
updatedAt` when `updatedAt > createdAt`. For that to be exact, a new note's `createdAt` and
`updatedAt` are written from the same timestamp (otherwise the database default and Prisma's
`@updatedAt` can differ by a few milliseconds), an unchanged save skips the write, and a soft
delete only sets `deletedAt`.

### Reminder

Stores follow-up reminders.

| Field        | Type         | Notes                                                 |
| ------------ | ------------ | ----------------------------------------------------- |
| `id`         | uuid         | Primary key                                           |
| `userId`     | uuid         | Owner → `User`                                        |
| `customerId` | uuid         | (`customerId`, `userId`) → `Customer`, cascade delete |
| `title`      | varchar(200) |                                                       |
| `dueDate`    | timestamptz  |                                                       |
| `completed`  | boolean      | Default `false`                                       |
| `createdAt`  | timestamptz  |                                                       |
| `updatedAt`  | timestamptz  |                                                       |
| `deletedAt`  | timestamptz? | Soft delete                                           |

## Design decisions

### 1. Data isolation is enforced by the database, not just the API

The API scopes every query with `userId`. As a second line of defence, child tables reference their
customer through a **composite foreign key**:

```sql
FOREIGN KEY ("customerId", "userId") REFERENCES "Customer"("id", "userId")
```

So a contact-history row owned by user A _cannot_ point at user B's customer. A bug in a service can't
link data across accounts; Postgres rejects the insert. (`Customer` has `@@unique([id, userId])` purely
to be the target of these keys.)

`userId` is deliberately kept on child tables (rather than reached through `customer`) so per-user
queries such as "recent activity across all customers" use an index without a join.

### 2. Soft deletion

`Customer`, `ContactHistory`, `Note` and `Reminder` have a nullable `deletedAt`.

- "Delete" in the API sets `deletedAt`; the row and its history stay recoverable.
- Repositories **must** filter `deletedAt: null` on every read. This is done explicitly in the repository
  layer (not hidden in a Prisma extension) so it is visible and testable.
- A soft-deleted customer hides its children because every child query goes through the customer.
- Deleting a **User** is a real delete and cascades to everything they own (account deletion / GDPR).

### 3. Identifiers: UUIDv7 stored as `uuid`

- `uuid` is 16 bytes vs. ~37 for `text`, so indexes are smaller.
- v7 UUIDs are time-ordered, so new rows append to the end of the primary-key index instead of
  landing at random positions (faster inserts, less index bloat), and ids sort by creation time.
- They are still unguessable enough that ids can be exposed in URLs (ownership is checked anyway).

### 4. Time zones

All timestamps are `timestamptz` (stored as UTC). `User.timezone` (IANA name, e.g. `Europe/London`)
lets the dashboard decide what "today" and "overdue" mean for that user.

### 5. Emails

- Emails are lower-cased by the API before saving. A `CHECK (email = lower(email))` constraint on
  `User` and `Customer` guarantees it, which makes the unique index on `User.email` effectively
  case-insensitive.
- `Customer.email` is **not** unique: duplicates are allowed, and the API returns a warning when a new or
  updated customer shares an email with an existing one. `@@index([userId, email])` makes that check
  cheap.

### 6. Sessions and refresh tokens

A **session** is one login; its **refresh tokens** are the chain of tokens issued as it is refreshed.

- **Hashed at rest.** Only a SHA-256 hash of each refresh token is stored, so a database leak doesn't
  leak usable tokens. (A fast hash is fine here, unlike passwords: the token is 256 random bits.)
- **Rotation.** Each refresh marks the presented token `rotatedAt` and issues a new one in the same
  session. The swap is a conditional update (`WHERE rotatedAt IS NULL`) inside a transaction, so two
  simultaneous refreshes can't both succeed.
- **Reuse detection.** Rotated tokens are kept for the life of the session. If one is presented again
  more than 10 seconds after rotation, it must have been copied, so the whole session is revoked
  (`REFRESH_TOKEN_REUSE`): both the attacker and the user are logged out. Within 10 seconds it's
  treated as a benign race (two tabs refreshing at once) and the client is told to retry.
- **Two expiries.** A refresh token expires 7 days after issue (idle timeout: an unused session dies);
  the session expires 30 days after login (absolute timeout: even an active session must log in again).
  New refresh tokens never outlive their session.
- **Instant revocation.** Access tokens carry the session id, and every authenticated request checks
  the session is still active (one primary-key lookup), so logout and reuse detection take effect
  immediately instead of when the 15-minute access token expires.
- **Housekeeping.** On each login the user's expired sessions, and sessions revoked more than 7 days
  ago, are deleted (their tokens cascade). A scheduled cleanup job can replace this later.

### 7. Length limits

Short identity fields use `varchar(n)` limits that match the API's validation schemas (names 100,
company 150, email 254, phone 50, reminder title 200). Long free text (`summary`, `outcome`, note
`content`) uses `text`, capped by validation instead.

### 8. Linguistic sorting with an explicit ICU collation

`firstName`, `lastName` and `company` use the ICU collation `und-x-icu`, so lists sort the way people
expect: `adams, de Silva, Mann, O'Brien, Ölsen, Zhang`.

Without it, sorting depends on the database server's operating system. The local Docker image is
Alpine-based, and musl libc doesn't implement locale collation, so its `en_US.utf8` silently sorts by
byte value (`Mann, O'Brien, Zhang, adams, de Silva, Ölsen`), while a glibc-based production server
would sort linguistically. An explicit ICU collation behaves the same everywhere ICU is available
(Alpine, Debian and the major hosted Postgres services). Prisma can't express column collations, so it's
set in a hand-written migration (`*_customer_name_collation`); Prisma ignores it when diffing.

### 9. Search with trigram indexes

Customer search is "contains, any case" (`ILIKE '%term%'`) across name, company, email and phone. A
B-tree index can't serve a leading wildcard, so without help Postgres scans every one of the user's
customers. `pg_trgm` GIN indexes on each searchable column let it go straight to the matches.

Measured on 550k customers (100 users with 5k each, one with 50k), counting matches for a rare term,
same data with and without the indexes, final schema:

| Account size     | Without trigram indexes | With  |
| ---------------- | ----------------------- | ----- |
| 50,000 customers | ~146 ms                 | ~6 ms |
| 5,000 customers  | ~15 ms                  | ~4 ms |

The count runs on every search (for paging), so this matters as accounts grow. Cost: roughly 60 MB of
index per 550k customers, and slightly slower writes. Notes:

- GIN indexes buffer new entries in a _pending list_ that autovacuum merges; right after a bulk import,
  searches are slower (~2× in testing) until that happens.
- Terms shorter than 3 characters can't use trigrams and fall back to scanning the user's customers.
- The API escapes `%` and `_` in search terms; Prisma's `contains` does not, and would otherwise
  treat them as wildcards.

### 10. Cursor paging for timelines

Contact history is paged with a cursor (the position of the last row seen) rather than page numbers.
Timelines are scrolled, and new interactions arrive while someone is scrolling; with page numbers those
would shift rows between pages (duplicates or gaps). A cursor continues exactly where it left off.

Rows are ordered by `(contactDate, id)`, so entries at the same moment still have a fixed order. "After
the cursor" is `contactDate < at OR (contactDate = at AND id < cursorId)`. Postgres can't start an index
scan from an `OR`, so the query also includes the redundant bound `contactDate <= at`, which it can.
Measured on 600k interactions (one user with 100k):

| Page position    | Without the extra bound | With it |
| ---------------- | ----------------------- | ------- |
| 2,000 rows deep  | 1.6 ms                  | 0.6 ms  |
| 50,000 rows deep | 16 ms                   | 0.5 ms  |

With the bound, a page costs the same however far the user has scrolled. The existing
`(userId, contactDate)` and `(customerId, contactDate)` indexes serve the feed, a customer's timeline
and type/date filters; no new indexes were needed (first page of the 100k feed: ~3 ms; one customer's
timeline: under 0.1 ms).

### 11. Dashboard aggregation

The dashboard is computed live from the tables on each request; there are no summary tables to keep in
sync. Grouping by day, week or month in the user's time zone, filling empty buckets with zero, and
finding each customer's latest contact need SQL that Prisma's query API can't express, so those queries
are raw SQL through Prisma's tagged template (all values are bound parameters).

Raw SQL doesn't apply the ownership and soft-delete rules automatically. Every dashboard query is built
from one of two shared fragments ("the user's active customers" and "the user's visible interactions",
which joins each interaction to its customer on `(id, userId)` and excludes deleted interactions and
customers in the trash). The tests were checked by removing each filter in turn and confirming a test
fails.

Interactions are counted up to the request's "now": the API accepts contact dates up to 5 minutes
in the future (clock drift), and without the cut-off those could appear in totals but fall outside
the last chart bucket.

Period boundaries are computed by Postgres in the user's time zone (`date_trunc` on local time, then
converted back), so daylight-saving changes and month lengths are handled by the database.

Measured on the heaviest realistic case, an account with 5,000 customers and 100,000 interactions over
three years (600k interactions in the table):

| Query (12-month period unless noted)                 | Time       |
| ---------------------------------------------------- | ---------- |
| Interactions vs previous period + distinct customers | ~38 ms     |
| Interactions per month (series)                      | ~26 ms     |
| Most contacted customers                             | ~18 ms     |
| Needs follow-up (latest contact for 5,000 customers) | ~14 ms     |
| Interactions, 30-day period                          | ~11 ms     |
| Status / source breakdowns                           | ~5 ms each |

The existing indexes serve all of these. A covering index on interactions was tested and not added: it
was no faster in testing and would add ~44 MB. If accounts grow far beyond this, the next step is
caching or pre-aggregated daily counts rather than more indexes.

## Indexes

Postgres does not index foreign keys automatically. Each index below exists for a specific query.

| Index                                                                          | Serves                                                    |
| ------------------------------------------------------------------------------ | --------------------------------------------------------- |
| `User(email)` unique                                                           | Login lookup, duplicate-account check                     |
| `RefreshToken(tokenHash)` unique                                               | Refresh-token lookup on every refresh                     |
| `RefreshToken(sessionId)`                                                      | Session cascade; "has a live token" check                 |
| `Session(userId, revokedAt)`                                                   | Active-session list, log out everywhere                   |
| `Session(expiresAt)`                                                           | Purging expired sessions                                  |
| `Customer(userId, status)`                                                     | Customer list filtered by status, pipeline counts         |
| `Customer(userId, createdAt)`                                                  | Customer list sorted by newest, "new this month" stats    |
| `Customer(userId, email)`                                                      | Duplicate-email warning, exact email filter               |
| `Customer(userId, lastName, firstName, id)`                                    | Sort by name (50k customers: 58 ms → under 1 ms per page) |
| `Customer` trigram GIN on `firstName`, `lastName`, `company`, `email`, `phone` | Search (decision 9)                                       |
| `Customer(id, userId)` unique                                                  | Target of the composite ownership foreign keys            |
| `ContactHistory(customerId, contactDate)`                                      | A customer's timeline; also covers the composite FK       |
| `ContactHistory(userId, contactDate)`                                          | Activity feed, date filters, dashboard "recent activity"  |
| `Note(customerId, createdAt)`, `Note(userId)`                                  | A customer's notes; user cascade                          |
| `Reminder(userId, completed, dueDate)`                                         | Overdue / today / upcoming views and counts               |
| `Reminder(customerId, dueDate)`                                                | A customer's reminders; also covers the composite FK      |

## Migrations

- `prisma/migrations/*_init` is the baseline; later migrations (e.g. `*_auth_sessions`) build on it.
- Some migrations contain hand-written SQL Prisma can't generate: the `pg_trgm` extension
  (`*_customer_search_indexes`) and column collations (`*_customer_name_collation`).
  Never edit a migration once it's committed: add a new one with `npm run db:migrate`.
- The `*_init` baseline was regenerated from scratch when the project moved
  from Supabase to a local Docker database, since no deployed database depended on the old history.
- The baseline also contains hand-written `CHECK` constraints (emails), which `schema.prisma` can't
  express. Prisma leaves them alone in later migrations.
- CI applies all migrations to a fresh database and fails if `schema.prisma` has changes that no
  migration covers.
