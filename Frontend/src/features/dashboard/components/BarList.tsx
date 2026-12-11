import { useId } from 'react';
import { Card, CardHeader } from '../../../components/ui/Card.tsx';
import { Skeleton } from '../../../components/ui/Skeleton.tsx';
import { formatNumber, formatPercent } from '../../../lib/format.ts';

export interface BarListItem {
  key: string;
  label: string;
  count: number;
  /** 0-1 share of the whole. */
  share: number;
}

interface BarListProps {
  title: string;
  description: string;
  items: BarListItem[] | undefined;
  emptyMessage: string;
}

/**
 * Horizontal bars for a breakdown: one hue (the categories are compared by length, not
 * told apart by colour), each value printed at the row's end so nothing needs a tooltip.
 */
export function BarList({ title, description, items, emptyMessage }: BarListProps) {
  const titleId = useId();
  const max = Math.max(1, ...(items ?? []).map((item) => item.count));
  const hasData = items?.some((item) => item.count > 0);

  return (
    <Card aria-labelledby={titleId}>
      <CardHeader titleId={titleId} title={title} description={description} />
      <div className="p-5 pt-4">
        {!items ? (
          <div className="space-y-4" aria-hidden>
            {Array.from({ length: 5 }, (_, i) => (
              <Skeleton key={i} className="h-7" />
            ))}
          </div>
        ) : !hasData ? (
          <p className="py-6 text-center text-sm text-slate-500">{emptyMessage}</p>
        ) : (
          <ul className="space-y-3.5">
            {items.map((item) => (
              <li key={item.key}>
                <div className="flex items-baseline justify-between gap-3 text-sm">
                  <span className="text-slate-700">{item.label}</span>
                  <span className="text-slate-500 tabular-nums">
                    <span className="font-semibold text-slate-900">{formatNumber(item.count)}</span>
                    <span className="ml-1.5 inline-block w-10 text-right">
                      {formatPercent(item.share)}
                    </span>
                  </span>
                </div>
                <div className="mt-1.5 h-2 rounded-r-[4px] bg-slate-100">
                  {item.count > 0 && (
                    <div
                      className="h-full rounded-r-[4px] bg-chart"
                      style={{ width: `${(item.count / max) * 100}%` }}
                    />
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </Card>
  );
}
