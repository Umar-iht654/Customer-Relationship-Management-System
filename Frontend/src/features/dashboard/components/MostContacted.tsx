import { MessagesSquare, Trophy } from 'lucide-react';
import { useId } from 'react';
import type { ContactStats } from '../../../api/types.ts';
import { Avatar } from '../../../components/ui/Avatar.tsx';
import { Card, CardHeader } from '../../../components/ui/Card.tsx';
import { EmptyState } from '../../../components/ui/EmptyState.tsx';
import { Skeleton } from '../../../components/ui/Skeleton.tsx';
import { cn } from '../../../lib/cn.ts';
import { formatDateTime, formatNumber, formatRelativeTime } from '../../../lib/format.ts';
import { stagger } from '../../../lib/motion.ts';
import { CustomerLink } from '../../customers/CustomerLink.tsx';
import { StatusBadge } from '../../customers/StatusBadge.tsx';

type Ranking = ContactStats['mostContacted'];

/**
 * The customers with the most interactions in the period, as a ranked list: who's getting
 * the attention. A thin bar behind each row compares them with the top one.
 */
export function MostContacted({
  ranking,
  description,
  timeZone,
  stale,
}: {
  ranking: Ranking | undefined;
  description: string;
  timeZone?: string;
  stale?: boolean;
}) {
  const titleId = useId();
  const top = Math.max(1, ...(ranking ?? []).map((r) => r.interactions));

  return (
    <Card aria-labelledby={titleId} className="flex flex-col">
      <CardHeader
        titleId={titleId}
        icon={<Trophy aria-hidden />}
        title="Most contacted"
        description={description}
        divided
      />
      {!ranking ? (
        <div className="space-y-3 p-4" aria-hidden>
          {Array.from({ length: 4 }, (_, i) => (
            <Skeleton key={i} className="h-9" />
          ))}
        </div>
      ) : ranking.length === 0 ? (
        <EmptyState
          compact
          icon={MessagesSquare}
          title="No interactions in this period"
          description="Customers you contact most will rank here."
        />
      ) : (
        <ol className={cn('divide-y divide-line transition-opacity', stale && 'opacity-60')}>
          {ranking.map(({ customer, interactions, lastContactDate }, index) => {
            const name = `${customer.firstName} ${customer.lastName}`;
            return (
              <li
                key={customer.id}
                style={stagger(index)}
                className="animate-rise-in relative flex items-center gap-3 px-4 py-2.5"
              >
                <div
                  aria-hidden
                  className="animate-bar-grow absolute inset-y-1 left-0 origin-left rounded-r-md bg-chart/[0.07]"
                  style={{ width: `${(interactions / top) * 100}%`, ...stagger(index, 40) }}
                />
                <span className="relative w-4 text-center text-xs font-semibold text-fg-subtle tabular-nums">
                  {index + 1}
                </span>
                <Avatar name={name} size="md" className="relative" />
                <div className="relative min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-fg">
                    <CustomerLink id={customer.id}>{name}</CustomerLink>
                  </p>
                  <p className="truncate text-xs text-fg-subtle">
                    Last contact{' '}
                    <time
                      dateTime={lastContactDate}
                      title={formatDateTime(lastContactDate, timeZone)}
                    >
                      {formatRelativeTime(lastContactDate)}
                    </time>
                  </p>
                </div>
                <span className="relative hidden sm:inline-flex">
                  <StatusBadge status={customer.status} />
                </span>
                <span className="relative w-12 text-right text-sm tabular-nums">
                  <span className="font-semibold text-fg">{formatNumber(interactions)}</span>
                  <span className="sr-only"> interactions</span>
                </span>
              </li>
            );
          })}
        </ol>
      )}
    </Card>
  );
}
