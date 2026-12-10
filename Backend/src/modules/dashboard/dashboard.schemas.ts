import { z } from 'zod';
import { ContactType, CustomerSource, CustomerStatus } from '../../generated/prisma/client.js';

// ---------------------------------------------------------------------------
// Periods
// ---------------------------------------------------------------------------

/**
 * Each period is a whole number of calendar units in the user's time zone, ending
 * with the current (partial) unit: `30d` = today and the 29 days before it.
 * "Previous" is the same number of units immediately before.
 */
export const PERIODS = {
  '7d': { unit: 'day', count: 7 },
  '30d': { unit: 'day', count: 30 },
  '12w': { unit: 'week', count: 12 },
  '12m': { unit: 'month', count: 12 },
} as const;

export type PeriodKey = keyof typeof PERIODS;
export type PeriodUnit = (typeof PERIODS)[PeriodKey]['unit'];

const periodSchema = z
  .enum(Object.keys(PERIODS) as [PeriodKey, ...PeriodKey[]])
  .default('30d')
  .meta({
    description:
      "Reporting period, in the user's time zone: `7d`/`30d` (daily buckets), `12w` (weekly, " +
      'weeks start Monday), `12m` (monthly). Each includes the current day/week/month so far.',
  });

export const customerStatsQuerySchema = z.object({ period: periodSchema });

export const contactStatsQuerySchema = z.object({
  period: periodSchema,
  staleAfterDays: z.coerce
    .number()
    .int()
    .min(1)
    .max(365)
    .default(30)
    .meta({ description: 'A customer "needs follow-up" after this many days without contact' }),
});

export const activityQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(50).default(10),
});

export type ContactStatsQuery = z.output<typeof contactStatsQuerySchema>;

// ---------------------------------------------------------------------------
// Responses (documentation)
// ---------------------------------------------------------------------------

const ratio = (description: string) =>
  z
    .number()
    .nullable()
    .meta({ description: `${description} (0-1, 3 decimals; null if undefined)` });

const comparisonSchema = z
  .object({
    current: z.number().int(),
    previous: z.number().int(),
    change: ratio('Relative change from previous to current, e.g. 0.25 = +25%'),
  })
  .meta({ id: 'PeriodComparison' });

const periodInfoSchema = z
  .object({
    key: z.enum(Object.keys(PERIODS) as [PeriodKey, ...PeriodKey[]]),
    granularity: z.enum(['day', 'week', 'month']),
    timezone: z.string(),
    from: z.iso.datetime(),
    to: z.iso.datetime(),
    previousFrom: z.iso.datetime(),
  })
  .meta({ id: 'DashboardPeriod' });

const seriesSchema = z
  .array(
    z.object({
      bucket: z
        .string()
        .meta({ description: 'Start of the day/week/month (local date, YYYY-MM-DD)' }),
      count: z.number().int(),
    }),
  )
  .meta({
    id: 'TimeSeries',
    description: 'One entry per bucket, oldest first; empty buckets are 0',
  });

const customerRefSchema = z.object({
  id: z.uuid(),
  firstName: z.string(),
  lastName: z.string(),
  company: z.string().nullable(),
  status: z.enum(CustomerStatus),
});

export const customerStatsSchema = z
  .object({
    period: periodInfoSchema,
    totals: z.object({
      customers: z.number().int(),
      openPipeline: z.number().int().meta({ description: 'Not yet won or lost' }),
      won: z.number().int(),
      lost: z.number().int(),
      winRate: ratio('won / (won + lost)'),
    }),
    newCustomers: comparisonSchema,
    newCustomersOverTime: seriesSchema,
    byStatus: z.array(
      z.object({ status: z.enum(CustomerStatus), count: z.number().int(), share: z.number() }),
    ),
    bySource: z.array(
      z.object({ source: z.enum(CustomerSource), count: z.number().int(), share: z.number() }),
    ),
  })
  .meta({ id: 'CustomerStats' });

export const contactStatsSchema = z
  .object({
    period: periodInfoSchema,
    interactions: comparisonSchema,
    customersContacted: z.number().int().meta({ description: 'Distinct customers this period' }),
    averagePerContactedCustomer: z.number().nullable(),
    byType: z.array(
      z.object({ type: z.enum(ContactType), count: z.number().int(), share: z.number() }),
    ),
    overTime: seriesSchema,
    mostContacted: z.array(
      z.object({
        customer: customerRefSchema,
        interactions: z.number().int(),
        lastContactDate: z.iso.datetime(),
      }),
    ),
    needsFollowUp: z.object({
      staleAfterDays: z.number().int(),
      count: z
        .number()
        .int()
        .meta({ description: 'All matching customers, not just those listed' }),
      customers: z
        .array(
          z.object({
            customer: customerRefSchema,
            lastContactDate: z.iso
              .datetime()
              .nullable()
              .meta({ description: 'null = never contacted' }),
            daysSinceContact: z.number().int().meta({
              description:
                'Days since last contact, or since the customer was added if never contacted',
            }),
          }),
        )
        .meta({ description: 'The 5 longest without contact' }),
    }),
  })
  .meta({ id: 'ContactStats' });

export const activityItemSchema = z
  .object({
    kind: z.enum(['CONTACT_RECORDED', 'CUSTOMER_ADDED']),
    at: z.iso
      .datetime()
      .meta({ description: 'When the interaction happened / the customer was added' }),
    customer: customerRefSchema,
    contact: z
      .object({
        id: z.uuid(),
        type: z.enum(ContactType),
        summary: z.string(),
        outcome: z.string().nullable(),
      })
      .nullable(),
  })
  .meta({ id: 'ActivityItem' });
