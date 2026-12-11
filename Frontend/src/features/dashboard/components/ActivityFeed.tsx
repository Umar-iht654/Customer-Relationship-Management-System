import { Activity, UserPlus } from 'lucide-react';
import { useId } from 'react';
import type { ActivityItem } from '../../../api/types.ts';
import { ErrorState } from '../../../components/feedback/ErrorState.tsx';
import { Card, CardHeader } from '../../../components/ui/Card.tsx';
import { EmptyState } from '../../../components/ui/EmptyState.tsx';
import { Skeleton } from '../../../components/ui/Skeleton.tsx';
import { formatDateTime, formatRelativeTime } from '../../../lib/format.ts';
import { CONTACT_TYPES, contactTypeNoun } from '../../contact-history/labels.ts';
import { CustomerLink } from '../../customers/CustomerLink.tsx';

interface ActivityFeedProps {
  items: ActivityItem[] | undefined;
  error: unknown;
  onRetry: () => void;
  timeZone?: string;
}

/** The newest interactions and new customers, as a timeline. */
export function ActivityFeed({ items, error, onRetry, timeZone }: ActivityFeedProps) {
  const titleId = useId();
  return (
    <Card aria-labelledby={titleId}>
      <CardHeader
        titleId={titleId}
        title="Recent activity"
        description="Latest interactions and new customers"
      />
      {error ? (
        <div className="p-5">
          <ErrorState error={error} title="Couldn't load activity" onRetry={onRetry} />
        </div>
      ) : !items ? (
        <div className="space-y-4 p-5" aria-hidden>
          {Array.from({ length: 5 }, (_, i) => (
            <Skeleton key={i} className="h-10" />
          ))}
        </div>
      ) : items.length === 0 ? (
        <EmptyState
          icon={Activity}
          title="No activity yet"
          description="Interactions and new customers will show up here."
        />
      ) : (
        <ol className="px-5 pt-4 pb-5">
          {items.map((item, index) => (
            <ActivityRow
              key={item.contact?.id ?? `customer-${item.customer.id}`}
              item={item}
              isLast={index === items.length - 1}
              timeZone={timeZone}
            />
          ))}
        </ol>
      )}
    </Card>
  );
}

function ActivityRow({
  item,
  isLast,
  timeZone,
}: {
  item: ActivityItem;
  isLast: boolean;
  timeZone?: string;
}) {
  const name = `${item.customer.firstName} ${item.customer.lastName}`;
  const contact = item.contact;
  const { icon: Icon } = contact ? CONTACT_TYPES[contact.type] : { icon: UserPlus };
  const label = contact ? contactTypeNoun(contact.type) : 'New customer';

  return (
    <li className="relative flex gap-3 pb-5 last:pb-0">
      {!isLast && <span aria-hidden className="absolute top-9 bottom-0 left-4 w-px bg-slate-200" />}
      <span className="relative flex size-8 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-blue-50 to-violet-50 text-blue-600 ring-1 ring-blue-100">
        <Icon aria-hidden className="size-4" />
      </span>
      <div className="min-w-0 flex-1 pt-0.5">
        <div className="flex items-baseline justify-between gap-3">
          <p className="truncate text-sm text-slate-900">
            {contact ? (
              <>
                <span className="font-medium">{label}</span> with{' '}
                <CustomerLink id={item.customer.id} className="font-medium">
                  {name}
                </CustomerLink>
              </>
            ) : (
              <>
                <CustomerLink id={item.customer.id} className="font-medium">
                  {name}
                </CustomerLink>{' '}
                added as a customer
              </>
            )}
          </p>
          <time
            dateTime={item.at}
            title={formatDateTime(item.at, timeZone)}
            className="shrink-0 text-xs text-slate-400"
          >
            {formatRelativeTime(item.at)}
          </time>
        </div>
        {contact ? (
          <p className="mt-0.5 line-clamp-2 text-sm text-slate-500">
            {contact.summary}
            {contact.outcome && <span className="text-slate-400"> · {contact.outcome}</span>}
          </p>
        ) : (
          item.customer.company && (
            <p className="mt-0.5 truncate text-sm text-slate-500">{item.customer.company}</p>
          )
        )}
      </div>
    </li>
  );
}
