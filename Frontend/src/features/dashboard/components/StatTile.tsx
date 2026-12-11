import { ArrowDownRight, ArrowUpRight, type LucideIcon, Minus } from 'lucide-react';
import type { ReactNode } from 'react';
import type { PeriodComparison } from '../../../api/types.ts';
import { Card } from '../../../components/ui/Card.tsx';
import { Skeleton } from '../../../components/ui/Skeleton.tsx';
import { cn } from '../../../lib/cn.ts';
import { formatChange } from '../../../lib/format.ts';

interface StatTileProps {
  label: string;
  icon: LucideIcon;
  /** Undefined while loading. */
  value: ReactNode | undefined;
  caption?: ReactNode;
  /** Shows the change against the previous period. Up is assumed to be good. */
  comparison?: { data: PeriodComparison; previousLabel: string };
}

export function StatTile({ label, icon: Icon, value, caption, comparison }: StatTileProps) {
  return (
    <Card className="p-5">
      <div className="flex items-center justify-between gap-3">
        <h3 className="text-sm font-medium text-slate-500">{label}</h3>
        <span className="flex size-8 items-center justify-center rounded-lg bg-gradient-to-br from-blue-50 to-violet-50 text-blue-600 ring-1 ring-blue-100">
          <Icon aria-hidden className="size-4" />
        </span>
      </div>
      {value === undefined ? (
        <div className="mt-3 space-y-2" aria-hidden>
          <Skeleton className="h-8 w-20" />
          <Skeleton className="h-4 w-32" />
        </div>
      ) : (
        <>
          <p className="mt-2 text-3xl font-semibold tracking-tight text-slate-900">{value}</p>
          <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
            {comparison && <Delta {...comparison} />}
            {caption && <span className="text-slate-500">{caption}</span>}
          </div>
        </>
      )}
    </Card>
  );
}

/** "+25% vs previous 30 days". Direction is shown by the arrow and sign, not colour alone. */
function Delta({ data, previousLabel }: { data: PeriodComparison; previousLabel: string }) {
  if (data.change === null) {
    // No baseline: the previous period had none.
    return <span className="text-slate-500">None in the {previousLabel}</span>;
  }
  const direction = data.change > 0 ? 'up' : data.change < 0 ? 'down' : 'flat';
  const Icon = direction === 'up' ? ArrowUpRight : direction === 'down' ? ArrowDownRight : Minus;
  return (
    <span className="inline-flex items-center gap-1.5">
      <span
        className={cn(
          'inline-flex items-center gap-0.5 rounded-md px-1.5 py-0.5 text-xs font-semibold',
          direction === 'up' && 'bg-emerald-50 text-emerald-700',
          direction === 'down' && 'bg-rose-50 text-rose-700',
          direction === 'flat' && 'bg-slate-100 text-slate-600',
        )}
      >
        <Icon aria-hidden className="size-3.5" />
        {formatChange(data.change)}
      </span>
      <span className="text-slate-500">vs {previousLabel}</span>
    </span>
  );
}
