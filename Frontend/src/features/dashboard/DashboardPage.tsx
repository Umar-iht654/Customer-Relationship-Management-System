import {
  BellRing,
  LayoutGrid,
  MessagesSquare,
  Trophy,
  UserCheck,
  UserPlus,
  Users,
  Workflow,
} from 'lucide-react';
import type { ReactNode } from 'react';
import { ErrorState } from '../../components/feedback/ErrorState.tsx';
import { PageBody, PageHeader } from '../../components/layout/Page.tsx';
import { SegmentedControl } from '../../components/ui/SegmentedControl.tsx';
import { formatDecimal, formatNumber, formatPercent } from '../../lib/format.ts';
import { useSession } from '../auth/hooks.ts';
import { CONTACT_TYPE_KEYS, CONTACT_TYPES } from '../contact-history/labels.ts';
import { SOURCE_LABELS, STATUS_DOT, STATUS_LABELS, STATUSES } from '../customers/labels.ts';
import { ActivityFeed } from './components/ActivityFeed.tsx';
import { BarList } from './components/BarList.tsx';
import { FollowUpList } from './components/FollowUpList.tsx';
import { MostContacted } from './components/MostContacted.tsx';
import { RemindersSummary } from './components/RemindersSummary.tsx';
import { StatGroup, StatTile } from './components/StatTile.tsx';
import { TrendChart } from './components/TrendChart.tsx';
import {
  PERIODS,
  useContactStats,
  useCustomerStats,
  usePeriod,
  useRecentActivity,
} from './hooks.ts';

const browserTimeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;

/**
 * The dashboard is split by what each number covers: "Overview" and "Pipeline" are all-time
 * figures, "Performance" follows the period picker in its own heading, so the picker only
 * sits above the things it changes.
 *
 * On very wide screens the follow-ups and activity move into a right-hand rail (by grid
 * placement alone, so they render once), keeping the numbers at a comfortable width while
 * the lists use the space beside them.
 */
export function DashboardPage() {
  const { data: user } = useSession();
  const [period, setPeriod] = usePeriod();
  const customers = useCustomerStats(period.value);
  const contacts = useContactStats(period.value);
  const activity = useRecentActivity();

  const c = customers.data;
  const h = contacts.data;
  const statsError = customers.error ?? contacts.error;

  return (
    <>
      <PageHeader
        title="Dashboard"
        icon={<LayoutGrid aria-hidden />}
        description={user ? `How ${user.businessName} is doing` : undefined}
      />

      <PageBody>
        <div className="grid gap-x-6 gap-y-8 2xl:grid-cols-[minmax(0,1fr)_400px]">
          <div className="min-w-0 space-y-8 2xl:row-span-2">
            {statsError ? (
              <ErrorState
                error={statsError}
                title="Couldn't load your statistics"
                onRetry={() => {
                  void customers.refetch();
                  void contacts.refetch();
                }}
              />
            ) : (
              <>
                <Section title="Overview" description="All customers, as of now">
                  <StatGroup className="xl:grid-cols-4">
                    <StatTile
                      label="Total customers"
                      icon={Users}
                      value={c && formatNumber(c.totals.customers)}
                    />
                    <StatTile
                      label="Open pipeline"
                      icon={Workflow}
                      value={c && formatNumber(c.totals.openPipeline)}
                      caption="Not yet won or lost"
                    />
                    <StatTile
                      label="Win rate"
                      icon={Trophy}
                      value={
                        c && (c.totals.winRate === null ? '—' : formatPercent(c.totals.winRate))
                      }
                      caption={
                        c &&
                        (c.totals.winRate === null
                          ? 'No won or lost customers yet'
                          : `${formatNumber(c.totals.won)} won · ${formatNumber(c.totals.lost)} lost`)
                      }
                    />
                    <StatTile
                      label="Needs follow-up"
                      icon={BellRing}
                      value={h && formatNumber(h.needsFollowUp.count)}
                      caption={h && `No contact in ${h.needsFollowUp.staleAfterDays}+ days`}
                    />
                  </StatGroup>
                </Section>

                <Section
                  title="Performance"
                  description={`${period.title}, compared with the ${period.previous}`}
                  action={
                    <SegmentedControl
                      label="Reporting period"
                      value={period.value}
                      options={PERIODS}
                      onChange={setPeriod}
                    />
                  }
                >
                  <div className="space-y-4">
                    <StatGroup className="lg:grid-cols-3">
                      <StatTile
                        label="New customers"
                        icon={UserPlus}
                        value={c && formatNumber(c.newCustomers.current)}
                        comparison={c && { data: c.newCustomers, previousLabel: period.previous }}
                        stale={customers.isPlaceholderData}
                      />
                      <StatTile
                        label="Interactions"
                        icon={MessagesSquare}
                        value={h && formatNumber(h.interactions.current)}
                        comparison={h && { data: h.interactions, previousLabel: period.previous }}
                        stale={contacts.isPlaceholderData}
                      />
                      <StatTile
                        label="Customers contacted"
                        icon={UserCheck}
                        value={h && formatNumber(h.customersContacted)}
                        caption={
                          h?.averagePerContactedCustomer != null
                            ? `${formatDecimal(h.averagePerContactedCustomer)} interactions each on average`
                            : h && 'No interactions in this period'
                        }
                        stale={contacts.isPlaceholderData}
                      />
                    </StatGroup>
                    <div className="grid gap-4 lg:grid-cols-2">
                      <TrendChart
                        title="New customers"
                        description={period.title}
                        valueLabel="New customers"
                        series={c?.newCustomersOverTime}
                        granularity={c?.period.granularity}
                        stale={customers.isPlaceholderData}
                      />
                      <TrendChart
                        title="Interactions"
                        description={period.title}
                        valueLabel="Interactions"
                        series={h?.overTime}
                        granularity={h?.period.granularity}
                        stale={contacts.isPlaceholderData}
                      />
                    </div>
                    <div className="grid gap-4 lg:grid-cols-2">
                      <BarList
                        title="Interactions by type"
                        description={`${period.title} · calls, emails, meetings and messages`}
                        emptyMessage="No interactions in this period."
                        items={
                          h &&
                          CONTACT_TYPE_KEYS.map((type) => {
                            const row = h.byType.find((t) => t.type === type);
                            return {
                              key: type,
                              label: CONTACT_TYPES[type].label,
                              icon: CONTACT_TYPES[type].icon,
                              count: row?.count ?? 0,
                              share: row?.share ?? 0,
                            };
                          }).sort((a, b) => b.count - a.count)
                        }
                      />
                      <MostContacted
                        ranking={h?.mostContacted}
                        description={`${period.title} · by number of interactions`}
                        timeZone={user?.timezone}
                        stale={contacts.isPlaceholderData}
                      />
                    </div>
                  </div>
                </Section>

                <Section title="Pipeline" description="All customers, as of now">
                  <div className="grid gap-4 lg:grid-cols-2">
                    <BarList
                      title="Customers by stage"
                      description="In pipeline order"
                      emptyMessage="No customers yet."
                      showDistribution
                      items={
                        c &&
                        STATUSES.map((status) => {
                          const row = c.byStatus.find((s) => s.status === status);
                          return {
                            key: status,
                            label: STATUS_LABELS[status],
                            count: row?.count ?? 0,
                            share: row?.share ?? 0,
                            color: STATUS_DOT[status],
                          };
                        })
                      }
                    />
                    <BarList
                      title="Lead sources"
                      description="Where customers found you, most common first"
                      emptyMessage="No customers yet."
                      items={c?.bySource
                        .filter((s) => s.count > 0)
                        .map((s) => ({
                          key: s.source,
                          label: SOURCE_LABELS[s.source],
                          count: s.count,
                          share: s.share,
                        }))}
                    />
                  </div>
                </Section>
              </>
            )}
          </div>

          {/* Follow-ups and activity: below the numbers, or the right-hand rail on 2xl. */}
          <div className="grid min-w-0 content-start gap-4 lg:grid-cols-2 2xl:sticky 2xl:top-[4.75rem] 2xl:col-start-2 2xl:row-start-1 2xl:grid-cols-1 2xl:self-start">
            <RemindersSummary timeZone={user?.timezone ?? browserTimeZone} />
            {!statsError && <FollowUpList followUps={h?.needsFollowUp} />}
            <ActivityFeed
              items={activity.data}
              error={activity.error}
              onRetry={() => void activity.refetch()}
              timeZone={user?.timezone}
            />
          </div>
        </div>
      </PageBody>
    </>
  );
}

function Section({
  title,
  description,
  action,
  children,
}: {
  title: string;
  description: string;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section aria-label={title}>
      <div className="mb-3 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="text-sm font-semibold text-fg">{title}</h2>
          <p className="text-xs text-fg-subtle">{description}</p>
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}
