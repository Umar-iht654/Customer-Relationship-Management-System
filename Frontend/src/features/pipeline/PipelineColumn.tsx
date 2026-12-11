import { useDroppable } from '@dnd-kit/core';
import { ChevronsLeftRight, ChevronsRightLeft } from 'lucide-react';
import { useId } from 'react';
import type { Customer, CustomerStatus } from '../../api/types.ts';
import { ErrorState } from '../../components/feedback/ErrorState.tsx';
import { Button } from '../../components/ui/Button.tsx';
import { Skeleton } from '../../components/ui/Skeleton.tsx';
import { cn } from '../../lib/cn.ts';
import { formatNumber } from '../../lib/format.ts';
import { stagger } from '../../lib/motion.ts';
import { STATUS_DOT, STATUS_LABELS } from '../customers/labels.ts';
import type { BoardFilters } from './api.ts';
import { columnTotal } from './boardCache.ts';
import { useColumn } from './hooks.ts';
import { PipelineCard } from './PipelineCard.tsx';

interface PipelineColumnProps {
  status: CustomerStatus;
  filters: BoardFilters;
  collapsed: boolean;
  onToggleCollapsed: () => void;
  onMove: (customer: Customer, to: CustomerStatus) => void;
  /** A card is being dragged from this column (so it isn't highlighted as a target). */
  isSource: boolean;
}

/**
 * One pipeline stage: its customers, most recently updated first, and a drop target for
 * cards from other stages. Collapsible to a narrow strip (still a drop target).
 */
export function PipelineColumn({
  status,
  filters,
  collapsed,
  onToggleCollapsed,
  onMove,
  isSource,
}: PipelineColumnProps) {
  const titleId = useId();
  const column = useColumn(status, filters);
  const { setNodeRef, isOver } = useDroppable({ id: status });
  const cards = column.data?.pages.flatMap((page) => page.data) ?? [];
  const total = columnTotal(column.data);
  const label = STATUS_LABELS[status];
  const highlight = isOver && !isSource;

  if (collapsed) {
    return (
      <section
        ref={setNodeRef}
        data-stage={status}
        aria-labelledby={titleId}
        className={cn(
          'relative flex w-11 shrink-0 flex-col items-center gap-3 rounded-xl border border-line bg-surface-subtle py-3 transition-colors',
          highlight && 'border-accent bg-accent-soft',
        )}
      >
        <button
          type="button"
          onClick={onToggleCollapsed}
          aria-label={`Expand ${label}`}
          aria-expanded={false}
          className="flex size-7 items-center justify-center rounded-md text-fg-subtle hover:bg-surface-muted hover:text-fg"
        >
          <ChevronsLeftRight aria-hidden className="size-3.5" />
        </button>
        <span aria-hidden className={cn('size-2 rounded-full', STATUS_DOT[status])} />
        <h2 id={titleId} className="text-xs font-semibold text-fg [writing-mode:vertical-rl]">
          {label}
          {total !== undefined && (
            <span className="mt-2 font-medium text-fg-subtle tabular-nums">
              {' '}
              {formatNumber(total)}
            </span>
          )}
        </h2>
      </section>
    );
  }

  return (
    <section
      aria-labelledby={titleId}
      className="relative flex w-72 shrink-0 snap-start flex-col overflow-hidden rounded-xl border border-line bg-surface-subtle lg:w-auto lg:min-w-64 lg:flex-1"
    >
      <header className="flex items-center gap-2 border-b border-line px-3 py-2.5">
        <span aria-hidden className={cn('size-2 rounded-full', STATUS_DOT[status])} />
        <h2 id={titleId} className="flex-1 truncate text-sm font-semibold text-fg">
          {label}
          {total !== undefined && (
            <span
              key={total}
              className="animate-value-in ml-2 rounded-full bg-surface-muted px-1.5 text-2xs font-medium text-fg-muted tabular-nums"
            >
              <span className="sr-only">, </span>
              {formatNumber(total)}
            </span>
          )}
        </h2>
        <button
          type="button"
          onClick={onToggleCollapsed}
          aria-label={`Collapse ${label}`}
          aria-expanded
          className="flex size-6 items-center justify-center rounded-md text-fg-subtle hover:bg-surface-muted hover:text-fg"
        >
          <ChevronsRightLeft aria-hidden className="size-3.5" />
        </button>
      </header>

      <div
        ref={setNodeRef}
        data-stage={status}
        className={cn(
          'scrollbar-thin flex-1 space-y-2 overflow-y-auto p-2 transition-colors',
          highlight && 'bg-accent-soft/60 ring-2 ring-accent/40 ring-inset',
          column.isPlaceholderData && 'opacity-60',
        )}
      >
        {column.isPending ? (
          <div className="space-y-2" aria-hidden>
            <Skeleton className="h-20 rounded-lg" />
            <Skeleton className="h-20 rounded-lg" />
          </div>
        ) : column.isError ? (
          <ErrorState
            error={column.error}
            title={`Couldn't load ${label}`}
            onRetry={() => void column.refetch()}
          />
        ) : cards.length === 0 ? (
          <p
            className={cn(
              'rounded-lg border border-dashed border-line-strong px-3 py-6 text-center text-xs text-fg-subtle transition-colors',
              highlight && 'border-accent text-accent-fg',
            )}
          >
            {highlight ? `Drop to move to ${label}` : 'No customers in this stage'}
          </p>
        ) : (
          <>
            {cards.map((customer, index) => (
              <PipelineCard
                key={customer.id}
                customer={customer}
                onMove={onMove}
                style={stagger(index, 20)}
              />
            ))}
            {column.hasNextPage && (
              <Button
                size="xs"
                variant="ghost"
                className="w-full"
                onClick={() => void column.fetchNextPage()}
                disabled={column.isFetchingNextPage}
              >
                {column.isFetchingNextPage
                  ? 'Loading…'
                  : `Load more (${formatNumber((total ?? 0) - cards.length)})`}
              </Button>
            )}
          </>
        )}
      </div>
    </section>
  );
}
