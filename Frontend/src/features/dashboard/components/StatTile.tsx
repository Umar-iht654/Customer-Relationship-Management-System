import { ArrowDownRight, ArrowUpRight, type LucideIcon, Minus } from 'lucide-react';
import type { ReactNode } from 'react';
import type { PeriodComparison } from '../../../api/types.ts';
import { Skeleton } from '../../../components/ui/Skeleton.tsx';
import { cn } from '../../../lib/cn.ts';
import { formatChange } from '../../../lib/format.ts';

/**
 * A row of metrics joined into one panel, split by hairlines (rather than separate cards),
 * so related numbers read as a set. Two columns on narrow screens.
 */
export function StatGroup({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div
      className={cn(
        // An odd last tile spans the row while two-up, so no empty cell shows through.
        'grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-line bg-line shadow-panel max-lg:[&>*:last-child:nth-child(odd)]:col-span-2',
        className,
      )}
    >
      {children}
    </div>
  );
}

interface StatTileProps {
  label: string;
  icon: LucideIcon;
  /** Undefined while loading. */
  value: ReactNode | undefined;
  caption?: ReactNode;
  /** Shows the change against the previous period. Up is assumed to be good. */
  comparison?: { data: PeriodComparison; previousLabel: string };
  /** Dims the numbers while newer ones load. */
  stale?: boolean;
}

export function StatTile({ label, icon: Icon, value, caption, comparison, stale }: StatTileProps) {
  return (
    <section className="flex min-w-0 flex-col bg-surface px-4 pt-3.5 pb-4">
      <div className="flex items-center gap-1.5 text-fg-muted">
        <Icon aria-hidden className="size-3.5 shrink-0 text-fg-subtle" />
        <h3 className="truncate text-xs font-medium">{label}</h3>
      </div>
      {value === undefined ? (
        <div className="mt-2.5 space-y-2" aria-hidden>
          <Skeleton className="h-7 w-16" />
          <Skeleton className="h-3.5 w-32" />
        </div>
      ) : (
        <div className={cn('transition-opacity', stale && 'opacity-60')}>
          {/* Keyed by the value, so a changed number briefly settles into place. */}
          <p
            key={typeof value === 'string' || typeof value === 'number' ? value : undefined}
            className="animate-value-in mt-1.5 text-2xl font-semibold tracking-tight text-fg tabular-nums"
          >
            {value}
          </p>
          <div className="mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-1 text-xs">
            {comparison && <Delta {...comparison} />}
            {caption && <span className="text-fg-subtle">{caption}</span>}
          </div>
        </div>
      )}
    </section>
  );
}

/** "+25% vs previous 30 days". Direction is shown by the arrow and sign, not colour alone. */
function Delta({ data, previousLabel }: { data: PeriodComparison; previousLabel: string }) {
  if (data.change === null) {
    // No baseline: the previous period had none.
    return <span className="text-fg-subtle">None in the {previousLabel}</span>;
  }
  const direction = data.change > 0 ? 'up' : data.change < 0 ? 'down' : 'flat';
  const Icon = direction === 'up' ? ArrowUpRight : direction === 'down' ? ArrowDownRight : Minus;
  return (
    <span className="inline-flex items-center gap-1.5">
      <span
        className={cn(
          'inline-flex h-5 items-center gap-0.5 rounded-md px-1 text-xs font-semibold tabular-nums',
          direction === 'up' && 'bg-success-soft text-success',
          direction === 'down' && 'bg-danger-soft text-danger',
          direction === 'flat' && 'bg-surface-muted text-fg-muted',
        )}
      >
        <Icon aria-hidden className="size-3.5" />
        {formatChange(data.change)}
      </span>
      <span className="text-fg-subtle">vs {previousLabel}</span>
    </span>
  );
}
