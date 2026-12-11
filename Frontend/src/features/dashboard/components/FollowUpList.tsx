import { BellRing, CheckCircle2 } from 'lucide-react';
import { useId } from 'react';
import type { ContactStats } from '../../../api/types.ts';
import { Avatar } from '../../../components/ui/Avatar.tsx';
import { Card, CardHeader } from '../../../components/ui/Card.tsx';
import { EmptyState } from '../../../components/ui/EmptyState.tsx';
import { Skeleton } from '../../../components/ui/Skeleton.tsx';
import { cn } from '../../../lib/cn.ts';
import { formatNumber } from '../../../lib/format.ts';
import { CustomerLink } from '../../customers/CustomerLink.tsx';
import { StatusBadge } from '../../customers/StatusBadge.tsx';
import { stagger } from '../../../lib/motion.ts';

type FollowUps = ContactStats['needsFollowUp'];

const days = (n: number) => `${formatNumber(n)} day${n === 1 ? '' : 's'}`;

/** Open-pipeline customers that have gone longest without contact. */
export function FollowUpList({ followUps }: { followUps: FollowUps | undefined }) {
  const titleId = useId();
  const description = followUps
    ? `Open-pipeline customers with no contact for ${days(followUps.staleAfterDays)} or more` +
      (followUps.count > followUps.customers.length
        ? ` · showing ${followUps.customers.length} of ${formatNumber(followUps.count)}, longest first`
        : '')
    : 'Open-pipeline customers that have gone quiet';

  return (
    <Card aria-labelledby={titleId}>
      <CardHeader
        titleId={titleId}
        icon={<BellRing aria-hidden />}
        title="Needs follow-up"
        description={description}
        divided
      />
      {!followUps ? (
        <div className="space-y-3 p-4" aria-hidden>
          {Array.from({ length: 4 }, (_, i) => (
            <Skeleton key={i} className="h-8" />
          ))}
        </div>
      ) : followUps.customers.length === 0 ? (
        <EmptyState
          compact
          icon={CheckCircle2}
          title="You're all caught up"
          description="Every open-pipeline customer has been contacted recently."
        />
      ) : (
        <ul className="divide-y divide-line">
          {followUps.customers.map(({ customer, lastContactDate, daysSinceContact }, index) => {
            const name = `${customer.firstName} ${customer.lastName}`;
            // Overdue by twice the threshold or more: flag it more strongly.
            const urgent = daysSinceContact >= followUps.staleAfterDays * 2;
            return (
              <li
                key={customer.id}
                style={stagger(index)}
                className="animate-rise-in flex items-center gap-3 px-4 py-2.5 transition-colors hover:bg-surface-subtle"
              >
                <Avatar name={name} size="md" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-fg">
                    <CustomerLink id={customer.id}>{name}</CustomerLink>
                  </p>
                  <p className={cn('truncate text-xs', urgent ? 'text-warning' : 'text-fg-subtle')}>
                    {lastContactDate
                      ? `Last contacted ${days(daysSinceContact)} ago`
                      : `Never contacted · added ${days(daysSinceContact)} ago`}
                  </p>
                </div>
                <StatusBadge status={customer.status} />
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}
