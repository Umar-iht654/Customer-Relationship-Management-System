import { BellRing, CalendarCheck2 } from 'lucide-react';
import { useId } from 'react';
import { Link } from 'react-router';
import type { ReminderCounts } from '../../../api/types.ts';
import { ErrorState } from '../../../components/feedback/ErrorState.tsx';
import { Card, CardHeader } from '../../../components/ui/Card.tsx';
import { Skeleton } from '../../../components/ui/Skeleton.tsx';
import { cn } from '../../../lib/cn.ts';
import { formatNumber } from '../../../lib/format.ts';
import { useNow } from '../../../lib/useNow.ts';
import { CustomerLink } from '../../customers/CustomerLink.tsx';
import { useReminderCounts, useReminders } from '../../reminders/hooks.ts';
import { formatDue, reminderStatus } from '../../reminders/reminderTime.ts';

const BUCKETS = [
  { key: 'overdue', label: 'Overdue', tone: 'text-danger' },
  { key: 'today', label: 'Due today', tone: 'text-warning' },
  { key: 'upcoming', label: 'Upcoming', tone: 'text-fg' },
] as const satisfies readonly { key: keyof ReminderCounts; label: string; tone: string }[];

const SHOWN = 4;

/**
 * Follow-ups at a glance: how many are overdue, due today and coming up (each linking to
 * that view of the Reminders page), and the next few to do.
 */
export function RemindersSummary({ timeZone }: { timeZone: string }) {
  const titleId = useId();
  const counts = useReminderCounts();
  const next = useReminders('open');
  const now = useNow();
  const items = next.data?.pages[0]?.data.slice(0, SHOWN);
  const c = counts.data;

  return (
    <Card aria-labelledby={titleId}>
      <CardHeader
        titleId={titleId}
        icon={<BellRing aria-hidden />}
        title="Reminders"
        description="Follow-ups still to do"
        action={
          <Link
            to="/reminders"
            className="rounded-md px-1.5 py-0.5 text-xs font-medium text-accent-fg hover:bg-accent-soft"
          >
            View all
          </Link>
        }
        divided
      />
      {counts.isError ? (
        <div className="p-4">
          <ErrorState
            error={counts.error}
            title="Couldn't load reminders"
            onRetry={() => void counts.refetch()}
          />
        </div>
      ) : (
        <>
          <ul
            aria-label="Reminder counts"
            className="grid grid-cols-3 divide-x divide-line border-b border-line"
          >
            {BUCKETS.map(({ key, label, tone }) => (
              <li key={key}>
                <Link
                  to={`/reminders?view=${key}`}
                  aria-label={c ? `${label}: ${formatNumber(c[key])}` : label}
                  className="group block px-4 py-3 transition-colors hover:bg-surface-subtle"
                >
                  <span className="block text-xs text-fg-muted group-hover:text-fg">{label}</span>
                  {c ? (
                    <span
                      key={c[key]}
                      className={cn(
                        'animate-value-in mt-0.5 block text-xl font-semibold tabular-nums',
                        c[key] > 0 ? tone : 'text-fg-faint',
                      )}
                    >
                      {formatNumber(c[key])}
                    </span>
                  ) : (
                    <Skeleton className="mt-1.5 h-6 w-8" />
                  )}
                </Link>
              </li>
            ))}
          </ul>
          {next.isError ? (
            <div className="p-4">
              <ErrorState
                error={next.error}
                title="Couldn't load your next reminders"
                onRetry={() => void next.refetch()}
              />
            </div>
          ) : !items ? (
            <div className="space-y-2 p-4" aria-hidden>
              <Skeleton className="h-8" />
              <Skeleton className="h-8" />
            </div>
          ) : items.length === 0 ? (
            <p className="flex items-center justify-center gap-2 px-4 py-6 text-sm text-fg-muted">
              <CalendarCheck2 aria-hidden className="size-4 text-success" />
              Nothing to follow up on.
            </p>
          ) : (
            <ul aria-label="Next up" className="divide-y divide-line">
              {items.map((reminder) => {
                const status = reminderStatus(reminder, now, timeZone);
                return (
                  <li key={reminder.id} className="flex items-center gap-3 px-4 py-2.5">
                    <span
                      aria-hidden
                      className={cn(
                        'size-2 shrink-0 rounded-full',
                        status === 'overdue'
                          ? 'bg-danger'
                          : status === 'today'
                            ? 'bg-warning'
                            : 'bg-fg-faint',
                      )}
                    />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm text-fg">{reminder.title}</p>
                      <p className="truncate text-xs text-fg-subtle">
                        <CustomerLink id={reminder.customer.id}>
                          {reminder.customer.firstName} {reminder.customer.lastName}
                        </CustomerLink>
                      </p>
                    </div>
                    <time
                      dateTime={reminder.dueDate}
                      className={cn(
                        'shrink-0 text-xs',
                        status === 'overdue'
                          ? 'font-medium text-danger'
                          : status === 'today'
                            ? 'font-medium text-warning'
                            : 'text-fg-muted',
                      )}
                    >
                      {formatDue(reminder.dueDate, timeZone, now)}
                    </time>
                  </li>
                );
              })}
            </ul>
          )}
        </>
      )}
    </Card>
  );
}
