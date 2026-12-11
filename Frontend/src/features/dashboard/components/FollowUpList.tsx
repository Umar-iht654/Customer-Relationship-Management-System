import { CheckCircle2 } from 'lucide-react';
import { useId } from 'react';
import type { ContactStats } from '../../../api/types.ts';
import { Avatar } from '../../../components/ui/Avatar.tsx';
import { Card, CardHeader } from '../../../components/ui/Card.tsx';
import { EmptyState } from '../../../components/ui/EmptyState.tsx';
import { Skeleton } from '../../../components/ui/Skeleton.tsx';
import { formatNumber } from '../../../lib/format.ts';
import { CustomerLink } from '../../customers/CustomerLink.tsx';
import { StatusBadge } from '../../customers/StatusBadge.tsx';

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
      <CardHeader titleId={titleId} title="Needs follow-up" description={description} />
      {!followUps ? (
        <div className="space-y-4 p-5" aria-hidden>
          {Array.from({ length: 4 }, (_, i) => (
            <Skeleton key={i} className="h-9" />
          ))}
        </div>
      ) : followUps.customers.length === 0 ? (
        <EmptyState
          icon={CheckCircle2}
          title="You're all caught up"
          description="Every open-pipeline customer has been contacted recently."
        />
      ) : (
        <ul className="divide-y divide-slate-100 px-5 pt-2 pb-3">
          {followUps.customers.map(({ customer, lastContactDate, daysSinceContact }) => {
            const name = `${customer.firstName} ${customer.lastName}`;
            return (
              <li key={customer.id} className="flex items-center gap-3 py-3">
                <Avatar name={name} size="sm" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-slate-900">
                    <CustomerLink id={customer.id}>{name}</CustomerLink>
                  </p>
                  <p className="truncate text-sm text-slate-500">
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
