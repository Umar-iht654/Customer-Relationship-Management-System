import type { LucideIcon } from 'lucide-react';
import { useId } from 'react';
import { Card, CardHeader } from '../../../components/ui/Card.tsx';
import { Skeleton } from '../../../components/ui/Skeleton.tsx';
import { cn } from '../../../lib/cn.ts';
import { formatNumber, formatPercent } from '../../../lib/format.ts';
import { stagger } from '../../../lib/motion.ts';

export interface BarListItem {
  key: string;
  label: string;
  count: number;
  /** 0-1 share of the whole. */
  share: number;
  /** A category colour (background class). Without one, bars use the data colour. */
  color?: string;
  /** An icon before the label (decorative: the label names the row). */
  icon?: LucideIcon;
}

interface BarListProps {
  title: string;
  description: string;
  items: BarListItem[] | undefined;
  emptyMessage: string;
  /**
   * Also draws the whole as one stacked bar above the rows (for parts of a whole whose
   * order matters, like pipeline stages). Needs `color` on every item.
   */
  showDistribution?: boolean;
}

/**
 * A breakdown as rows with in-row bars: compared by length, with each value printed at the
 * row's end so nothing needs a tooltip. Colour, where used, only echoes the label.
 */
export function BarList({
  title,
  description,
  items,
  emptyMessage,
  showDistribution,
}: BarListProps) {
  const titleId = useId();
  const max = Math.max(1, ...(items ?? []).map((item) => item.count));
  const hasData = items?.some((item) => item.count > 0);

  return (
    <Card aria-labelledby={titleId} className="flex flex-col">
      <CardHeader titleId={titleId} title={title} description={description} />
      <div className="flex-1 px-4 pt-3 pb-4">
        {!items ? (
          <div className="space-y-3" aria-hidden>
            {Array.from({ length: 5 }, (_, i) => (
              <Skeleton key={i} className="h-6" />
            ))}
          </div>
        ) : !hasData ? (
          <p className="py-8 text-center text-sm text-fg-muted">{emptyMessage}</p>
        ) : (
          <>
            {showDistribution && (
              <div
                aria-hidden
                className="animate-bar-grow mb-4 flex h-2 origin-left gap-0.5 overflow-hidden rounded-full"
              >
                {items
                  .filter((item) => item.count > 0)
                  .map((item) => (
                    <div
                      key={item.key}
                      className={cn(
                        'h-full transition-[flex-grow] duration-500 first:rounded-l-full last:rounded-r-full',
                        item.color,
                      )}
                      style={{ flexGrow: item.count }}
                    />
                  ))}
              </div>
            )}
            <ul className="space-y-1">
              {items.map((item, index) => (
                <li
                  key={item.key}
                  className="relative grid h-7 grid-cols-[minmax(0,1fr)_auto] items-center gap-3 text-sm"
                >
                  {/* The bar sits behind the label, as a tinted band. */}
                  <div aria-hidden className="absolute inset-y-0 left-0 right-24 rounded-md">
                    {item.count > 0 && (
                      <div
                        className={cn(
                          'animate-bar-grow h-full origin-left rounded-md opacity-[0.14] transition-[width] duration-500',
                          item.color ?? 'bg-chart',
                        )}
                        style={{ width: `${(item.count / max) * 100}%`, ...stagger(index, 40) }}
                      />
                    )}
                  </div>
                  <span className="relative flex min-w-0 items-center gap-2 pl-2 text-fg">
                    {item.color && (
                      <span
                        aria-hidden
                        className={cn('size-2 shrink-0 rounded-full', item.color)}
                      />
                    )}
                    {item.icon && (
                      <item.icon aria-hidden className="size-3.5 shrink-0 text-fg-subtle" />
                    )}
                    <span className="truncate">{item.label}</span>
                  </span>
                  <span className="relative flex items-baseline gap-2 tabular-nums">
                    <span className="font-medium text-fg">{formatNumber(item.count)}</span>
                    <span className="w-10 text-right text-xs text-fg-subtle">
                      {formatPercent(item.share)}
                    </span>
                  </span>
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
    </Card>
  );
}
