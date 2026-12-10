import {
  type ContactType,
  type CustomerSource,
  type CustomerStatus,
  Prisma,
} from '../../generated/prisma/client.js';
import { prisma } from '../../lib/prisma.js';
import type { PeriodUnit } from './dashboard.schemas.js';

/**
 * Dashboard aggregations. Time-zone-aware bucketing, gap-filling and "latest contact
 * per customer" need SQL that Prisma's query API can't express, so several queries
 * here are raw SQL via Prisma's tagged template (every value is a bound parameter,
 * never string-interpolated).
 *
 * Raw SQL doesn't get the ownership and soft-delete rules for free, so every query
 * starts from one of the two fragments below. Each is covered by isolation tests.
 */

/** The user's active customers, as `c`. */
const activeCustomers = (userId: string) => Prisma.sql`
  "Customer" c
  WHERE c."userId" = ${userId}::uuid AND c."deletedAt" IS NULL`;

/**
 * The user's visible interactions up to `asOf`, as `h`, joined to their customer `c`:
 * not deleted, and not belonging to a customer in the trash. The join uses the composite
 * (id, userId) key, which also guarantees both rows belong to the same user.
 *
 * `asOf` (the request's "now") excludes interactions dated slightly in the future (the
 * API allows 5 minutes for clock drift), so totals and chart buckets always agree.
 */
const visibleInteractions = (userId: string, asOf: Date) => Prisma.sql`
  "ContactHistory" h
  JOIN "Customer" c ON c.id = h."customerId" AND c."userId" = h."userId"
  WHERE h."userId" = ${userId}::uuid AND h."deletedAt" IS NULL AND c."deletedAt" IS NULL
    AND h."contactDate" <= ${asOf}`;

const plural = { day: 'days', week: 'weeks', month: 'months' } as const;

export interface ResolvedPeriod {
  from: Date;
  previousFrom: Date;
}

export interface SeriesPoint {
  bucket: string;
  count: number;
}

export interface CustomerRef {
  id: string;
  firstName: string;
  lastName: string;
  company: string | null;
  status: CustomerStatus;
}

const customerRefSelect = {
  id: true,
  firstName: true,
  lastName: true,
  company: true,
  status: true,
} satisfies Prisma.CustomerSelect;

/** Turns flat SQL rows (customer columns prefixed `customer_`) into a nested ref. */
function toCustomerRef(row: {
  customer_id: string;
  customer_firstName: string;
  customer_lastName: string;
  customer_company: string | null;
  customer_status: CustomerStatus;
}): CustomerRef {
  return {
    id: row.customer_id,
    firstName: row.customer_firstName,
    lastName: row.customer_lastName,
    company: row.customer_company,
    status: row.customer_status,
  };
}

const customerColumns = Prisma.sql`
  c.id AS "customer_id", c."firstName" AS "customer_firstName", c."lastName" AS "customer_lastName",
  c.company AS "customer_company", c.status AS "customer_status"`;

export const dashboardRepository = {
  /**
   * Start of the period and of the previous period, computed by Postgres in the
   * user's time zone (so DST changes and month lengths are handled correctly).
   */
  async resolvePeriod(
    timezone: string,
    now: Date,
    unit: PeriodUnit,
    count: number,
  ): Promise<ResolvedPeriod> {
    const span = `${count - 1} ${plural[unit]}`;
    const back = `${count} ${plural[unit]}`;
    const [row] = await prisma.$queryRaw<ResolvedPeriod[]>`
      SELECT (p.local_from AT TIME ZONE ${timezone}) AS "from",
             ((p.local_from - ${back}::interval) AT TIME ZONE ${timezone}) AS "previousFrom"
      FROM (
        SELECT date_trunc(${unit}, ${now}::timestamptz AT TIME ZONE ${timezone}) - ${span}::interval
          AS local_from
      ) p`;
    if (!row) throw new Error('Could not resolve the reporting period');
    return row;
  },

  /**
   * Counts per local day/week/month from `from` to `now`, including empty buckets.
   * `events` must select one timestamptz column named `at`.
   */
  async series(
    events: Prisma.Sql,
    timezone: string,
    unit: PeriodUnit,
    from: Date,
    now: Date,
  ): Promise<SeriesPoint[]> {
    return prisma.$queryRaw<SeriesPoint[]>`
      WITH buckets AS (
        SELECT generate_series(
          date_trunc(${unit}, ${from}::timestamptz AT TIME ZONE ${timezone}),
          date_trunc(${unit}, ${now}::timestamptz AT TIME ZONE ${timezone}),
          ${`1 ${unit}`}::interval
        ) AS b
      ),
      counts AS (
        SELECT date_trunc(${unit}, e.at AT TIME ZONE ${timezone}) AS b, count(*)::int AS n
        FROM (${events}) e
        GROUP BY 1
      )
      SELECT to_char(buckets.b, 'YYYY-MM-DD') AS bucket, COALESCE(counts.n, 0)::int AS count
      FROM buckets LEFT JOIN counts ON counts.b = buckets.b
      ORDER BY buckets.b`;
  },

  /** Events for `series`: customers added since `from`. */
  customersAddedSince(userId: string, from: Date): Prisma.Sql {
    return Prisma.sql`SELECT c."createdAt" AS at FROM ${activeCustomers(userId)} AND c."createdAt" >= ${from}`;
  },

  /** Events for `series`: interactions since `from`. */
  interactionsSince(userId: string, from: Date, now: Date): Prisma.Sql {
    return Prisma.sql`SELECT h."contactDate" AS at FROM ${visibleInteractions(userId, now)} AND h."contactDate" >= ${from}`;
  },

  // --- Customers -------------------------------------------------------------

  async countByStatus(userId: string) {
    const rows = await prisma.customer.groupBy({
      by: ['status'],
      where: { userId, deletedAt: null },
      _count: { _all: true },
    });
    return new Map<CustomerStatus, number>(rows.map((r) => [r.status, r._count._all]));
  },

  async countBySource(userId: string) {
    const rows = await prisma.customer.groupBy({
      by: ['source'],
      where: { userId, deletedAt: null },
      _count: { _all: true },
    });
    return new Map<CustomerSource, number>(rows.map((r) => [r.source, r._count._all]));
  },

  async newCustomerCounts(userId: string, from: Date, previousFrom: Date) {
    const [row] = await prisma.$queryRaw<{ current: number; previous: number }[]>`
      SELECT count(*) FILTER (WHERE c."createdAt" >= ${from})::int AS current,
             count(*) FILTER (WHERE c."createdAt" < ${from})::int AS previous
      FROM ${activeCustomers(userId)} AND c."createdAt" >= ${previousFrom}`;
    return row ?? { current: 0, previous: 0 };
  },

  // --- Interactions ----------------------------------------------------------

  async interactionCounts(userId: string, from: Date, previousFrom: Date, now: Date) {
    const [row] = await prisma.$queryRaw<
      { current: number; previous: number; customersContacted: number }[]
    >`
      SELECT count(*) FILTER (WHERE h."contactDate" >= ${from})::int AS current,
             count(*) FILTER (WHERE h."contactDate" < ${from})::int AS previous,
             count(DISTINCT h."customerId") FILTER (WHERE h."contactDate" >= ${from})::int
               AS "customersContacted"
      FROM ${visibleInteractions(userId, now)} AND h."contactDate" >= ${previousFrom}`;
    return row ?? { current: 0, previous: 0, customersContacted: 0 };
  },

  async interactionsByType(userId: string, from: Date, now: Date) {
    const rows = await prisma.$queryRaw<{ type: ContactType; count: number }[]>`
      SELECT h.type, count(*)::int AS count
      FROM ${visibleInteractions(userId, now)} AND h."contactDate" >= ${from}
      GROUP BY h.type`;
    return new Map<ContactType, number>(rows.map((r) => [r.type, r.count]));
  },

  async mostContacted(userId: string, from: Date, now: Date, limit: number) {
    const rows = await prisma.$queryRaw<
      (Parameters<typeof toCustomerRef>[0] & { interactions: number; lastContactDate: Date })[]
    >`
      SELECT ${customerColumns}, count(*)::int AS interactions,
             max(h."contactDate") AS "lastContactDate"
      FROM ${visibleInteractions(userId, now)} AND h."contactDate" >= ${from}
      GROUP BY c.id
      ORDER BY interactions DESC, "lastContactDate" DESC, c.id
      LIMIT ${limit}`;
    return rows.map((r) => ({
      customer: toCustomerRef(r),
      interactions: r.interactions,
      lastContactDate: r.lastContactDate,
    }));
  },

  /**
   * Open-pipeline customers (not won or lost) whose last visible interaction, or
   * creation date if they've never been contacted, is before `cutoff`. Returns the
   * `limit` longest-waiting plus the total count. The lateral subquery reads only
   * each customer's newest interaction via the (customerId, contactDate) index.
   */
  async needsFollowUp(userId: string, cutoff: Date, limit: number) {
    // Written out in full (not via activeCustomers) because the LATERAL join has to sit
    // between FROM and WHERE. The same ownership and soft-delete rules apply.
    const rows = await prisma.$queryRaw<
      (Parameters<typeof toCustomerRef>[0] & {
        lastContactDate: Date | null;
        since: Date;
        total: number;
      })[]
    >`
      SELECT ${customerColumns}, last.at AS "lastContactDate",
             COALESCE(last.at, c."createdAt") AS since,
             count(*) OVER ()::int AS total
      FROM "Customer" c
      LEFT JOIN LATERAL (
        SELECT h."contactDate" AS at
        FROM "ContactHistory" h
        WHERE h."customerId" = c.id AND h."userId" = c."userId" AND h."deletedAt" IS NULL
        ORDER BY h."contactDate" DESC
        LIMIT 1
      ) last ON true
      WHERE c."userId" = ${userId}::uuid AND c."deletedAt" IS NULL
        AND c.status NOT IN ('WON', 'LOST')
        AND COALESCE(last.at, c."createdAt") < ${cutoff}
      ORDER BY since ASC, c.id
      LIMIT ${limit}`;
    return {
      total: rows[0]?.total ?? 0,
      customers: rows.map((row) => ({
        customer: toCustomerRef(row),
        lastContactDate: row.lastContactDate,
        since: row.since,
      })),
    };
  },

  // --- Recent activity -------------------------------------------------------

  recentInteractions(userId: string, limit: number) {
    return prisma.contactHistory.findMany({
      where: { userId, deletedAt: null, customer: { deletedAt: null } },
      select: {
        id: true,
        type: true,
        summary: true,
        outcome: true,
        contactDate: true,
        customer: { select: customerRefSelect },
      },
      orderBy: [{ contactDate: 'desc' }, { id: 'desc' }],
      take: limit,
    });
  },

  recentCustomers(userId: string, limit: number) {
    return prisma.customer.findMany({
      where: { userId, deletedAt: null },
      select: { ...customerRefSelect, createdAt: true },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: limit,
    });
  },
};
