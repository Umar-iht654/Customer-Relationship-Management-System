# CRM Frontend

React single-page app for the CRM, written in TypeScript and built with Vite and Tailwind CSS.
It talks to the API in [`../Backend`](../Backend/README.md) through a typed client generated
from the API's OpenAPI document.

## Getting started

Requirements: Node.js 22.22+ (24 recommended) with a current npm (`npm install -g npm@latest`;
npm 11.6 writes a lock file that newer npm rejects in `npm ci`), and the backend running locally
(see its README).

```bash
npm install
npm run dev          # http://localhost:5173
```

The app calls `http://localhost:5000/api/v1` by default. To use another API, copy `.env.example`
to `.env` and set `VITE_API_BASE_URL`. The API only accepts requests from origins in its
`CORS_ORIGINS` (default `http://localhost:5173`), so the dev server refuses to start on another port.

With the backend's demo seed (`npm run db:seed` in Backend/) you can log in as
`demo@example.com` / `DemoPassword123!`.

## Scripts

| Script                    | What it does                                                        |
| ------------------------- | ------------------------------------------------------------------- |
| `npm run dev`             | Dev server with hot reload                                          |
| `npm run build`           | Type-check and build for production into `dist/`                    |
| `npm run preview`         | Serve the production build locally                                  |
| `npm test`                | Run the tests once (`test:watch` to re-run on change)               |
| `npm run test:coverage`   | Tests with a coverage report in `coverage/`                         |
| `npm run api:generate`    | Regenerate the API types from the backend (after API changes)       |
| `npm run api:check`       | Fail if the API types are out of date with the backend (CI runs it) |
| `npm run check`           | Type-check, lint, format check and tests: run before pushing        |
| `npm run lint` / `format` | ESLint / Prettier (`lint:fix`, `format` fix issues)                 |

### Changing dependencies

CI installs with `npm ci`, which refuses a lockfile that doesn't match `package.json` exactly.
After adding, removing or upgrading a package, run **`npm ci --dry-run`** before pushing; it should
print `up to date`.

On Windows, npm 11 can write a lockfile its own `npm ci` rejects: it drops entries for the packages
bundled inside Tailwind's WebAssembly fallback (`@tailwindcss/oxide-wasm32-wasi`, e.g. `@emnapi/core`),
and CI fails with `Missing: @emnapi/... from lock file`. Running `npm install` again doesn't help.
Instead, start from the last lockfile CI accepted (`git checkout <commit> -- package-lock.json`) and
add only the new packages' entries, or regenerate the lockfile on Linux (e.g. WSL or a container).

## Project structure

```
src/
  main.tsx               Entry point: providers + browser router
  app/                   App wiring
    routes.tsx           The route table (shared by the app and tests)
    AppProviders.tsx     TanStack Query provider, session-ended handling, devtools
    queryClient.ts       Query defaults (caching, which errors are retried)
  api/                   Talking to the backend
    client.ts            Typed API client: auth header, token refresh and retry
    session.ts           In-memory access token and "session ended" events
    errors.ts            ApiError (status, code, message, details, requestId)
    types.ts             Readable aliases for the generated types (User, Customer, ...)
    schema.gen.ts        Generated from the OpenAPI document: don't edit
  features/<feature>/    One folder per feature (auth, customers, contact-history, notes,
                         reminders, pipeline, dashboard, settings, landing):
    api.ts               Query keys and API calls
    hooks.ts             TanStack Query hooks used by components
    *Page.tsx            Route components; components/ for feature-only pieces
  components/
    layout/              App shell: sidebar, mobile drawer, command palette (⌘K), page
                         header/body (Page.tsx), navigation items (navigation.ts)
    ui/                  Design-system primitives: Button/IconButton, Card, Badge, Avatar,
                         fields (FormField), Table, PropertyList, Menu, Dialog, Tooltip, Kbd,
                         SegmentedControl, EmptyState, Skeleton, useModal
    feedback/            Loading and error states, toast notifications (useToast)
  pages/                 App-level pages that belong to no feature (404, route errors)
  lib/                   Formatting, time zones (timezone.ts), URL state (useSearchParamsState),
                         class names, user agents
  config/env.ts          Build-time configuration (VITE_* variables)
  test/                  Test setup, mock API server (MSW), fixtures, render helpers
openapi/openapi.json     Snapshot of the backend's OpenAPI document (generated)
scripts/                 API type generation
```

Features import from `api/`, `components/` and `config/`, and may use another feature's hooks
(e.g. `useSession` from auth); shared code never imports from a feature.

## API types and client

The backend generates its OpenAPI document from the same Zod schemas that validate requests.
`npm run api:generate` reads that document straight from the backend source (no running API or
database needed; the backend's dependencies must be installed) and writes
`openapi/openapi.json` and `src/api/schema.gen.ts`. Commit both. CI fails if they're stale, so
regenerate after changing the API.

Calls are checked against the API at compile time: paths, path/query parameters, request bodies
and response bodies.

```ts
import { api, unwrap } from '../../api/client.ts';

const { data, meta } = await unwrap(api.GET('/customers', { params: { query: { q: 'smith' } } }));
```

`unwrap` returns the response body or throws an `ApiError`. Branch on `error.code` (the API's
stable error codes), and show `error.message` (always safe to display).

### Authentication

- **Sign up and log in:** `/register` and `/login` share `AuthLayout` and link to each other,
  carrying over the email typed and the page the visitor was heading to. Sign-up signs the user
  straight in, sends the browser's time zone (so the account's dashboards are right from the
  start), and mirrors the API's password policy: 15–128 characters, no forced character types.
- **Server errors stay put:** an error the API returned for a field (such as "An account with
  this email already exists") stays until that field is changed, rather than clearing on blur.

- **Access token:** kept in memory only (`api/session.ts`), never in localStorage, and sent as
  `Authorization: Bearer`.
- **Refresh token:** an httpOnly cookie that page scripts can't read. On page load
  `useSession()` exchanges it for an access token, which restores the session after a reload.
- **Expired access token:** when a call fails with `TOKEN_EXPIRED`, the client refreshes once and
  retries. Calls in flight share a single refresh, and a `REFRESH_CONFLICT` from another tab is
  retried once.
- **Session ended:** if the session is over (refresh rejected, or token revoked), every cached
  query is dropped and `RequireAuth` sends the user to `/login`, then back afterwards.

## Data fetching

Server data lives in TanStack Query, not in component state or a global store. Each feature
defines hierarchical query keys in its `api.ts` (`customerKeys.list(params)`), so related caches
can be invalidated together after a mutation:

```ts
queryClient.invalidateQueries({ queryKey: customerKeys.lists() });
```

After a change, invalidate everything the change can affect. For customers that's
`invalidateCustomerData(queryClient)` (in `features/customers/hooks.ts`): every customer list
(active, trash, filtered pages, email lookups) and every dashboard statistic, so all views agree.
Inline edits such as changing a customer's stage update the cached lists optimistically, and roll
back if the API refuses.

Feedback for a mutation that can outlive its component (for example "Undo" in a notification
after a dialog has closed) belongs in `useMutation`'s own callbacks: TanStack Query skips the
callbacks passed to `mutate()` once their component has unmounted.

Queries are fresh for 30 seconds. Network failures and 5xx responses are retried twice. 4xx
responses are not retried, because the same request would fail again. The React Query devtools
are available in development (bottom-right button).

## Routing

React Router, configured in `src/app/routes.tsx`.

- **Signed-in pages:** nested under the `RequireAuth` layout route, then `AppLayout`.
- **Code splitting:** signed-in pages are `lazy` routes, so each page's code (the dashboard's
  charting library in particular) downloads only when that page is first opened.
- **Errors:** an error thrown while rendering a route shows `RouteErrorPage` instead of a blank
  screen.

Page state that's worth sharing or keeping on reload lives in the URL:

- the customer list's search, filters, sort and page (`/customers?status=WON&sort=name-asc`);
- the dashboard period (`/dashboard?period=12w`);
- a customer profile's timeline filters (`/customers/:id?type=CALL,EMAIL&from=2026-01-01`).

Update URL state with `useSearchParamsState` (`lib/`), not React Router's `setSearchParams(fn)`
directly: the latter passes `fn` the params from the last render, so two quick changes (say,
"Clear filters" then a date) would lose the first.

Customer names link to their profile (`/customers/:id`) through `CustomerLink`, which remembers
the page it came from, so the profile's back link returns to the filtered list or the dashboard.

## Dates and time zones

Dates are shown, entered and filtered in the user's **account** time zone (`user.timezone`),
the same zone the API uses for dashboard buckets, even if the browser is elsewhere.
`lib/timezone.ts` converts between instants and `<input type="date">` / `datetime-local`
values in that zone, including the daylight-saving edge cases:

- a time that happens twice (clocks going back) means the first;
- a time that never happens (clocks going forward) lands just after the jump.

Date-range filters are whole days. "To" includes the whole end day, sent as the start of the
following day, because the API's `to` is exclusive.

## UI

### Design system

Everything visual is a named token in `src/index.css` (Tailwind CSS v4 `@theme`), used through
the utilities Tailwind generates from it. Components never use raw palette colours (`slate-*`,
`blue-*`) for chrome, so the look can be retuned in one place.

| Token group | Utilities                                           | Use                                           |
| ----------- | --------------------------------------------------- | --------------------------------------------- |
| Surfaces    | `bg-surface`, `-subtle`, `-muted`, `-emphasis`      | Page, panels/sidebar, hover/chips, pressed    |
| Lines       | `border-line`, `border-line-strong`                 | Hairlines and dividers; control borders       |
| Text        | `text-fg`, `-muted`, `-subtle`, `-faint`            | Body, secondary, captions, placeholders/empty |
| Ink         | `bg-ink`                                            | The primary action (near-black buttons)       |
| Accent      | `accent`, `accent-fg`, `accent-soft`, `accent-line` | Links, focus, selection, data only            |
| Feedback    | `success`, `warning`, `danger` (+ `-soft`)          | States and deltas, always with text/icons     |
| Data        | `chart`, `chart-grid`, `chart-axis`                 | Chart series and chrome                       |
| Elevation   | `shadow-xs`, `shadow-panel`, `shadow-popover`       | Controls, panels, menus/dialogs               |

- **Type:** Inter, self-hosted. The scale is compact: `text-sm` is 13px (the body size),
  `text-xs` 12px, `text-2xs` 11px for section labels.
- **Stage colours** live with the stage labels (`features/customers/labels.ts`: `STATUS_STYLES`
  for badges, `STATUS_DOT` for dots and bars), so a stage looks the same everywhere.
- **Primitives** (`components/ui`): build pages from these rather than styling from scratch.
  `Card`/`CardHeader` for panels, `Table`/`TH`/`TD` for record tables, `PropertyList` for a
  record's attributes, `Badge`, `Avatar` (circle for people, square for organisations, tinted
  per name), `Button`/`IconButton`, `Menu` (accessible menu button), `Tooltip`, `Kbd`,
  `SegmentedControl`, `EmptyState`, `Skeleton`, and the form fields (`compact` for toolbars).

### Brand

- **Name:** KithbookCRM ("kith": the people you know; "book": your contact book). In UI
  copy, write it as one word; the wordmark sets "Kithbook" in full weight and "CRM" quieter.
- **Mark:** a book spine with two pages fanning open, forming a K; the two pages (white and
  periwinkle) also read as two people side by side. Use `BrandGlyph` / `BrandMark` /
  `Wordmark` from `components/layout/BrandMark.tsx` in the app.
- **Files:** `public/favicon.svg` (the mark on its ink tile), `public/apple-touch-icon.png`,
  and `public/brand/`: `kithbook-mark.svg` (tile), `kithbook-glyph.svg` (no tile, for light
  backgrounds), `kithbook-logo.svg` (mark + wordmark; outline the text before print use).
- **Colour:** `brand` (#7d97ff) is for the logo and brand moments only; UI state uses
  `accent`. Keep clear space around the mark of at least a quarter of its width.

### Layout and navigation

- **Shell:** a light sidebar (workspace/account menu, search, Dashboard and Customers, the
  pipeline stages as saved views with live counts, Trash, Settings). From `lg` it's sticky and
  collapses to icons (remembered in localStorage); below `lg`, a top bar opens it in a drawer.
- **Pages** use `PageHeader` (sticky top bar: breadcrumbs, title, summary, actions) and
  `PageBody` from `components/layout/Page.tsx`. Content runs full width: record tables are
  edge-to-edge, the dashboard adds a right-hand rail on `2xl`, and record pages put attributes
  in a side panel beside the timeline.
- **Command palette:** ⌘K / Ctrl+K (or Search in the sidebar) jumps to any page or stage, adds a
  customer, or searches customers by name, company, email or phone.
- **Adding a section:** add a route in `routes.tsx` and an entry in
  `components/layout/navigation.ts` (the sidebar and the command palette both read it).
- **Only what's implemented:** don't add buttons or menu items for features that don't exist
  yet. Settings shows the email but can't change it, because the API doesn't offer that.

### Forms

The customer form (`features/customers/CustomerFormDialog.tsx`) is the pattern for forms:

- **Pure form module:** values, validation and request-building live in a plain module
  (`customerForm.ts`), with unit tests. The rules mirror the API's Zod schemas; the API still
  validates everything, and `errorsFromApi` maps its `VALIDATION_ERROR` details back onto the
  fields.
- **When fields are checked:** on blur once the field has been edited, live while a flagged field
  is being fixed, and all at once on submit, after which focus moves to the first problem.
  Tabbing past an untouched field doesn't flag it.
- **Accessible errors:** `FormField` links the label, the error (`aria-invalid`,
  `aria-describedby`) and any hint to the control.
- **Edits send only changed fields:** a cleared optional field is sent as `null`; nothing
  changed means no request.
- **Duplicate emails warn, not block:** two customers can share an inbox. The form checks the
  email as you type (an exact `?email=` lookup) and shows a notice. After saving or
  restoring, the API's `DUPLICATE_EMAIL` warning is shown as a notification.

### Contact history

A customer's interactions (`features/contact-history`) load a page at a time through the API's
cursor (`useInfiniteQuery`, "Load older interactions"), grouped by day.

- **Changes refresh everything they affect.** Recording, editing or deleting an interaction calls
  `invalidateInteractionData`: the timelines, the customer data and every dashboard statistic.
- **Deleting is permanent.** The API has no restore for interactions, so the confirmation says
  so and no Undo is offered (unlike customers, which go to the trash).

### Notes

A customer's notes (`features/notes`) sit in the profile's side panel, under Details: standing
information about the customer, kept apart from the timeline of interactions.

- **Data:** `useNotes` is an infinite query (10 per page, newest first, "Show older notes").
  Creating, editing or deleting a note invalidates only that customer's list
  (`noteKeys.list(customerId)`): notes don't feed the dashboard or the customer record.
  `invalidateCustomerData` also refreshes notes, so restoring a customer brings its notes back.
- **Editing:** `NoteEditor` is one multiline box for adding and editing. Enter adds a line,
  Ctrl/⌘+Enter saves, Escape cancels an edit. `noteForm.ts` mirrors the API's rules (trimmed,
  1–10,000 characters, line breaks kept) and shows a counter near the limit. If saving fails the
  text is kept. Saving an unchanged note just closes the box, so it isn't marked edited.
- **Dates:** each note shows when it was created (date and time in the account time zone) and,
  once changed, "Edited …" with the exact time on hover. Long notes start collapsed with
  "Show more".
- **Deleting** asks first and can't be undone (the API has no restore for notes).

### Reminders

Follow-up reminders (`features/reminders`) have their own page (`/reminders`) and a panel on each
customer's profile, between Details and Notes.

- **Reminders page:** a full-width list with tabs for All open, Overdue, Today, Upcoming and
  Completed, each with its count; the tab is kept in the URL (`?view=overdue`). "All open" groups
  the reminders under Overdue / Due today / Upcoming headings. Each row has a round checkbox to
  complete it, the title, the customer (linked) and when it's due, coloured by urgency.
- **Profile panel:** the customer's open reminders, soonest first, and their completed ones behind a
  "Completed (n)" toggle. "Add reminder" there doesn't ask who it's for.
- **Navigation:** Reminders in the sidebar shows how many are due (overdue + today), red when
  something is overdue; the command palette has "Add reminder" and "Go to Reminders".
- **Adding and editing:** `ReminderFormDialog` asks what to follow up on, for whom (a searchable
  `CustomerPicker` combobox, unless the customer is known) and when: a date and time in the account
  time zone, with quick picks (Tomorrow, Next Monday, In a week, all at 9am). `reminderForm.ts`
  mirrors the API's rules and sends only changed fields on edit.
- **Time:** `reminderTime.ts` decides a reminder's status exactly as the API's views do (in the
  account time zone) and writes due dates as "Today, 4:00 PM", "Tomorrow, 9:00 AM" or
  "Mon, 22 Jun, 9:00 AM". Lists and counts refetch every few minutes, and `useNow` re-renders the
  labels each minute, so a reminder moves from "today" to "overdue" without a reload.
- **Data:** every reminder change invalidates `reminderKeys.all` (lists, counts, the profile panel,
  the sidebar badge); moving a customer to or from the trash does too. Completing shows a
  notification with **Undo**; deleting asks first and can't be undone.

### Pipeline board

`/pipeline` (`features/pipeline`) shows the sales pipeline as a Kanban board: a column per
stage, in pipeline order, and a card per customer. It's also linked from the Customers page
("Board view") and back ("Table view").

- **Moving a card** changes the customer's stage through the existing API
  (`PATCH /customers/:id { status }`); there's no board-specific endpoint. Drag it with a mouse or
  finger (it starts after 6px of movement, so a click still opens the profile or the menu), from
  the keyboard (focus the card's grip, Space to pick up, ←/→ to change column, Space to drop,
  Escape to cancel), or choose a stage from the card's ⋯ menu.
- **Drag and drop** uses `@dnd-kit/core`. `dnd.ts` has a keyboard coordinate getter that jumps a
  card a whole column at a time (the default nudges 25px), and screen-reader announcements
  ("Picked up Grace Hopper, in New lead", "… moved to Won").
- **Data:** each column is its own infinite query (`useColumn`, 25 cards per page, most recently
  updated first, "Load more"); the count is the API's `meta.total`. Columns are cached under
  `customers/board` (so `invalidateCustomerData` refreshes them) but apart from
  `customers/list`, whose updaters expect single pages.
- **Optimistic moves:** `useMoveCustomer` moves the card between the cached columns at once
  (`boardCache.ts`, with counts kept in step), shows a notification with **Undo**, puts the card
  back and explains if the API refuses, and refreshes every customer view and statistic after.
- **Filters:** search and source narrow every column and are kept in the URL
  (`/pipeline?q=…&source=WEBSITE`). Columns can be collapsed to a strip (still a drop target);
  which are collapsed is remembered in localStorage.
- **Layout:** columns share the width on large screens and scroll sideways when they don't fit
  (snapping column by column on phones). The board and its columns are `relative`, so visually
  hidden text inside them can't widen the page while it scrolls.

### Settings

- **Profile:** name, business name and time zone are edited in one form (`ProfileForm`); the email
  is shown but fixed. The time zone list is every IANA zone the browser knows, grouped by region
  with its current offset ("London (GMT+1)"), plus a "Use this device's" shortcut. Saving sends only
  what changed (`PATCH /auth/me`) and puts the returned user straight into the session cache, so the
  new names show everywhere at once; a new time zone also refetches the dashboard and reminders,
  whose day boundaries depend on it.
- **Password:** current, new and confirm (`PasswordForm`), checked with the sign-up policy before
  sending (`POST /auth/password`). A wrong current password comes back as a field error, not a 401,
  so it never signs the user out. Afterwards the notification says how many other devices were
  signed out, and the sessions list reloads.
- **API field errors** are mapped onto fields with `fieldErrorsFromApi` (`api/errors.ts`), which
  understands the API's paths (`body.currentPassword` → `currentPassword`). The customer and sign-up
  forms use it too.

### Dashboard analytics

Besides the overview, performance and pipeline sections, the dashboard shows everything else the
statistics endpoints return: **interactions by type** and the **most contacted** customers (both for
the selected period, from `GET /dashboard/contact-history`), and a **reminders summary** (counts per
view, each linking to it, and the next few to do, from `/reminders/counts` and `/reminders`).

### Dialogs and notifications

- **`Dialog`:** a modal. Render it conditionally; it traps focus, closes on Escape, and returns
  focus to where it was. Use `role="alertdialog"` for confirmations, with focus on the safe
  choice (Cancel). The mobile navigation drawer and the command palette use the same `useModal`
  behaviour.
- **Stacked modals:** `useModal` keeps a stack of open modals and only the topmost handles
  Escape and Tab. Opening the command palette over a half-filled form, then pressing Escape,
  closes just the palette; the form and what was typed stay.
- **`useToast()`:** short-lived notifications (bottom right), with an optional action such as
  "Undo". Errors are announced as alerts, everything else politely. **Alt+N** moves focus to the
  newest notification (its action, else its close button), so "Undo" is reachable from the
  keyboard; a focused or hovered notification doesn't time out.
- **`Menu`:** the panel is portalled to `<body>` and positioned (`position: fixed`) from its
  trigger, so scrolling or transformed containers (a board column, an animated card) can't clip
  it. It opens upwards when there's no room below, stays on screen, and closes if the page
  scrolls under it.
- **The trash:** moving a customer to the trash is a soft delete, so the confirmation says it can
  be undone, and the notification offers an immediate Undo. Restoring happens from the Trash view
  (`/customers?view=trash`).

### Charts

Charts follow a few rules so they stay honest and accessible:

- **One series per chart, in the `chart` colour.** No dual axes. Category colours (pipeline
  stages) only ever echo a printed label, never carry meaning alone.
- **Straight line segments.** Trend lines connect points directly, because the values are
  whole-number counts per day, week or month.
- **Every value is readable without hovering.** Each trend chart has a "Show table" view, and
  the breakdown bars print their values.
- **Change is never colour alone.** Comparisons with the previous period carry an arrow and a
  signed percentage.

## Testing

[Vitest](https://vitest.dev) with jsdom, [Testing Library](https://testing-library.com) and
[MSW](https://mswjs.io).

- **Mocked API:** MSW intercepts `fetch`, so tests run the real API client, providers and routes
  against a mock API.
- **Default handlers:** `src/test/server.ts` describes a signed-out visitor. Override them per
  test with `server.use(...)`, and use `apiError()` for responses in the API's error format.
- **Unhandled requests fail:** a request with no handler fails the test.
- **Typed fixtures:** fixtures in `src/test/fixtures.ts` use the generated API types, so they
  break when the API changes.
- **Stateful mocks for workflows:** `features/customers/CustomerManagement.test.tsx` serves the
  customer endpoints from an in-memory store, with dashboard totals computed from it, so a
  test can check that saving one thing refreshes the other views.
- **Whole-app rendering:** `renderApp('/path')` renders the whole app at a URL with a fresh query
  cache, and returns Testing Library's helpers, a `userEvent` instance and the router.

Put tests next to the code they test, as `*.test.ts(x)`.
