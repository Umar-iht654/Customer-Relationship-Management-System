import {
  BellRing,
  MessagesSquare,
  Trophy,
  UserPlus,
  Users,
  Workflow,
  UserCheck,
} from 'lucide-react';
import type { ReactNode } from 'react';
import { ErrorState } from '../../components/feedback/ErrorState.tsx';
import { PageHeader } from '../../components/ui/PageHeader.tsx';
import { SegmentedControl } from '../../components/ui/SegmentedControl.tsx';
import { formatDecimal, formatNumber, formatPercent } from '../../lib/format.ts';
import { useSession } from '../auth/hooks.ts';
import { SOURCE_LABELS, STATUS_LABELS, STATUSES } from '../customers/labels.ts';
import { ActivityFeed } from './components/ActivityFeed.tsx';
import { BarList } from './components/BarList.tsx';
import { FollowUpList } from './components/FollowUpList.tsx';
import { StatTile } from './components/StatTile.tsx';
import { TrendChart } from './components/TrendChart.tsx';
import {
  PERIODS,
  useContactStats,
  useCustomerStats,
  usePeriod,
  useRecentActivity,
} from './hooks.ts';

/**
 * The dashboard is split by what each number covers: "Overview" and "Pipeline" are all-time
 * figures, "Performance" follows the period picker in its own heading, so the picker only
 * sits above the things it changes.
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
    <div className="space-y-8">
      <PageHeader
        title="Dashboard"
        description={user ? `How ${user.businessName} is doing` : undefined}
      />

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
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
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
                value={c && (c.totals.winRate === null ? '—' : formatPercent(c.totals.winRate))}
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
            </div>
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
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                <StatTile
                  label="New customers"
                  icon={UserPlus}
                  value={c && formatNumber(c.newCustomers.current)}
                  comparison={c && { data: c.newCustomers, previousLabel: period.previous }}
                />
                <StatTile
                  label="Interactions"
                  icon={MessagesSquare}
                  value={h && formatNumber(h.interactions.current)}
                  comparison={h && { data: h.interactions, previousLabel: period.previous }}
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
                />
              </div>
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
            </div>
          </Section>

          <Section title="Pipeline" description="All customers, as of now">
            <div className="grid gap-4 lg:grid-cols-2">
              <BarList
                title="Customers by stage"
                description="In pipeline order"
                emptyMessage="No customers yet."
                items={
                  c &&
                  STATUSES.map((status) => {
                    const row = c.byStatus.find((s) => s.status === status);
                    return {
                      key: status,
                      label: STATUS_LABELS[status],
                      count: row?.count ?? 0,
                      share: row?.share ?? 0,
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

      <div className="grid gap-4 lg:grid-cols-2">
        {!statsError && <FollowUpList followUps={h?.needsFollowUp} />}
        <ActivityFeed
          items={activity.data}
          error={activity.error}
          onRetry={() => void activity.refetch()}
          timeZone={user?.timezone}
        />
      </div>
    </div>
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
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="text-base font-semibold text-slate-900">{title}</h2>
          <p className="text-sm text-slate-500">{description}</p>
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}
