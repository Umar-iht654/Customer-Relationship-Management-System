import { AppError } from '../../errors/AppError.js';
import { ContactType, CustomerSource, CustomerStatus } from '../../generated/prisma/client.js';
import { userRepository } from '../users/user.repository.js';
import { dashboardRepository } from './dashboard.repository.js';
import { type ContactStatsQuery, PERIODS, type PeriodKey } from './dashboard.schemas.js';

const DAY_MS = 24 * 60 * 60 * 1000;
const TOP_N = 5;

/** a / b rounded to 3 decimals, or null when b is 0. */
const ratio = (a: number, b: number) => (b === 0 ? null : Math.round((a / b) * 1000) / 1000);
const share = (count: number, total: number) => ratio(count, total) ?? 0;
const comparison = (current: number, previous: number) => ({
  current,
  previous,
  change: ratio(current - previous, previous),
});

/** Every enum value with its count (0 if absent), in enum order. */
function breakdown<T extends string>(values: T[], counts: Map<T, number>) {
  const total = [...counts.values()].reduce((sum, n) => sum + n, 0);
  return values.map((value) => {
    const count = counts.get(value) ?? 0;
    return { value, count, share: share(count, total) };
  });
}

/** The user's time zone and the resolved period boundaries. */
async function periodFor(userId: string, key: PeriodKey, now: Date) {
  const user = await userRepository.findById(userId);
  if (!user) throw AppError.unauthorized();
  const { unit, count } = PERIODS[key];
  const { from, previousFrom } = await dashboardRepository.resolvePeriod(
    user.timezone,
    now,
    unit,
    count,
  );
  return {
    key,
    granularity: unit,
    timezone: user.timezone,
    from,
    to: now,
    previousFrom,
  };
}

export const dashboardService = {
  async customerStats(userId: string, periodKey: PeriodKey) {
    const now = new Date();
    const period = await periodFor(userId, periodKey, now);
    const { timezone, granularity, from, previousFrom } = period;

    const [byStatus, bySource, newCustomers, newCustomersOverTime] = await Promise.all([
      dashboardRepository.countByStatus(userId),
      dashboardRepository.countBySource(userId),
      dashboardRepository.newCustomerCounts(userId, from, previousFrom),
      dashboardRepository.series(
        dashboardRepository.customersAddedSince(userId, from),
        timezone,
        granularity,
        from,
        now,
      ),
    ]);

    const statuses = breakdown(Object.values(CustomerStatus), byStatus);
    const count = (status: CustomerStatus) => byStatus.get(status) ?? 0;
    const total = statuses.reduce((sum, s) => sum + s.count, 0);
    const won = count('WON');
    const lost = count('LOST');

    return {
      period,
      totals: {
        customers: total,
        openPipeline: total - won - lost,
        won,
        lost,
        winRate: ratio(won, won + lost),
      },
      newCustomers: comparison(newCustomers.current, newCustomers.previous),
      newCustomersOverTime,
      byStatus: statuses.map(({ value, ...rest }) => ({ status: value, ...rest })),
      // Biggest sources first; ties keep enum order.
      bySource: breakdown(Object.values(CustomerSource), bySource)
        .map(({ value, ...rest }) => ({ source: value, ...rest }))
        .sort((a, b) => b.count - a.count),
    };
  },

  async contactStats(userId: string, query: ContactStatsQuery) {
    const now = new Date();
    const period = await periodFor(userId, query.period, now);
    const { timezone, granularity, from, previousFrom } = period;
    const cutoff = new Date(now.getTime() - query.staleAfterDays * DAY_MS);

    const [counts, byType, overTime, mostContacted, stale] = await Promise.all([
      dashboardRepository.interactionCounts(userId, from, previousFrom, now),
      dashboardRepository.interactionsByType(userId, from, now),
      dashboardRepository.series(
        dashboardRepository.interactionsSince(userId, from, now),
        timezone,
        granularity,
        from,
        now,
      ),
      dashboardRepository.mostContacted(userId, from, now, TOP_N),
      dashboardRepository.needsFollowUp(userId, cutoff, TOP_N),
    ]);

    return {
      period,
      interactions: comparison(counts.current, counts.previous),
      customersContacted: counts.customersContacted,
      averagePerContactedCustomer: ratio(counts.current, counts.customersContacted),
      byType: breakdown(Object.values(ContactType), byType).map(({ value, ...rest }) => ({
        type: value,
        ...rest,
      })),
      overTime,
      mostContacted,
      needsFollowUp: {
        staleAfterDays: query.staleAfterDays,
        count: stale.total,
        customers: stale.customers.map(({ since, ...rest }) => ({
          ...rest,
          daysSinceContact: Math.floor((now.getTime() - since.getTime()) / DAY_MS),
        })),
      },
    };
  },

  /** Interactions and new customers, merged newest first. */
  async recentActivity(userId: string, limit: number) {
    const [interactions, customers] = await Promise.all([
      dashboardRepository.recentInteractions(userId, limit),
      dashboardRepository.recentCustomers(userId, limit),
    ]);

    const items = [
      ...interactions.map(({ customer, contactDate, ...contact }) => ({
        kind: 'CONTACT_RECORDED' as const,
        at: contactDate,
        customer,
        contact,
      })),
      ...customers.map(({ createdAt, ...customer }) => ({
        kind: 'CUSTOMER_ADDED' as const,
        at: createdAt,
        customer,
        contact: null,
      })),
    ];
    return items.sort((a, b) => b.at.getTime() - a.at.getTime()).slice(0, limit);
  },
};
