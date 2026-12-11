import type { CustomerStatus } from '../../api/types.ts';
import { cn } from '../../lib/cn.ts';
import { STATUS_LABELS } from './labels.ts';

/** Tints help scanning a list; the text label always carries the meaning. */
const STYLES: Record<CustomerStatus, string> = {
  NEW_LEAD: 'bg-blue-50 text-blue-700 ring-blue-600/15',
  CONTACTED: 'bg-indigo-50 text-indigo-700 ring-indigo-600/15',
  INTERESTED: 'bg-violet-50 text-violet-700 ring-violet-600/15',
  PROPOSAL_SENT: 'bg-amber-50 text-amber-800 ring-amber-600/20',
  WON: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20',
  LOST: 'bg-slate-100 text-slate-600 ring-slate-500/15',
};

export function StatusBadge({ status }: { status: CustomerStatus }) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-xs font-medium whitespace-nowrap ring-1 ring-inset',
        STYLES[status],
      )}
    >
      <span aria-hidden className="size-1.5 rounded-full bg-current opacity-70" />
      {STATUS_LABELS[status]}
    </span>
  );
}
