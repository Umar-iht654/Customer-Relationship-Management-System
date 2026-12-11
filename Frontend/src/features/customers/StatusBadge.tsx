import type { CustomerStatus } from '../../api/types.ts';
import { cn } from '../../lib/cn.ts';
import { STATUS_DOT, STATUS_LABELS, STATUS_STYLES } from './labels.ts';

export function StatusBadge({ status }: { status: CustomerStatus }) {
  return (
    <span
      className={cn(
        'inline-flex h-6 items-center gap-1.5 rounded-md px-2 text-xs font-medium whitespace-nowrap',
        STATUS_STYLES[status],
      )}
    >
      <span aria-hidden className={cn('size-1.5 rounded-full', STATUS_DOT[status])} />
      {STATUS_LABELS[status]}
    </span>
  );
}
