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
import { stagger } from '../../../lib/motion.ts';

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
        icon={<Activity aria-hidden />}
        title="Recent activity"
        description="Latest interactions and new customers"
        divided
      />
      {error ? (
        <div className="p-4">
          <ErrorState error={error} title="Couldn't load activity" onRetry={onRetry} />
        </div>
      ) : !items ? (
        <div className="space-y-4 p-4" aria-hidden>
          {Array.from({ length: 5 }, (_, i) => (
            <Skeleton key={i} className="h-9" />
          ))}
        </div>
      ) : items.length === 0 ? (
        <EmptyState
          compact
          icon={Activity}
          title="No activity yet"
          description="Interactions and new customers will show up here."
        />
      ) : (
        <ol className="px-4 pt-3.5 pb-4">
          {items.map((item, index) => (
            <ActivityRow
              key={item.contact?.id ?? `customer-${item.customer.id}`}
              item={item}
              isLast={index === items.length - 1}
              index={index}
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
  index,
  timeZone,
}: {
  item: ActivityItem;
  isLast: boolean;
  index: number;
  timeZone?: string;
}) {
  const name = `${item.customer.firstName} ${item.customer.lastName}`;
  const contact = item.contact;
  const { icon: Icon } = contact ? CONTACT_TYPES[contact.type] : { icon: UserPlus };
  const label = contact ? contactTypeNoun(contact.type) : 'New customer';

  return (
    <li style={stagger(index)} className="animate-rise-in relative flex gap-3 pb-4 last:pb-0">
      {!isLast && <span aria-hidden className="absolute top-7 bottom-0 left-3 w-px bg-line" />}
      <span className="relative flex size-6 shrink-0 items-center justify-center rounded-full border border-line bg-surface text-fg-muted shadow-xs">
        <Icon aria-hidden className="size-3" />
      </span>
      <div className="min-w-0 flex-1 pt-0.5">
        <div className="flex items-baseline justify-between gap-3">
          <p className="truncate text-sm text-fg-muted">
            {contact ? (
              <>
                <span className="font-medium text-fg">{label}</span> with{' '}
                <CustomerLink id={item.customer.id} className="font-medium text-fg">
                  {name}
                </CustomerLink>
              </>
            ) : (
              <>
                <CustomerLink id={item.customer.id} className="font-medium text-fg">
                  {name}
                </CustomerLink>{' '}
                added as a customer
              </>
            )}
          </p>
          <time
            dateTime={item.at}
            title={formatDateTime(item.at, timeZone)}
            className="shrink-0 text-xs text-fg-subtle"
          >
            {formatRelativeTime(item.at)}
          </time>
        </div>
        {contact ? (
          <p className="mt-0.5 line-clamp-2 text-xs text-fg-subtle">
            {contact.summary}
            {contact.outcome && <span className="text-fg-faint"> · {contact.outcome}</span>}
          </p>
        ) : (
          item.customer.company && (
            <p className="mt-0.5 truncate text-xs text-fg-subtle">{item.customer.company}</p>
          )
        )}
      </div>
    </li>
  );
}
