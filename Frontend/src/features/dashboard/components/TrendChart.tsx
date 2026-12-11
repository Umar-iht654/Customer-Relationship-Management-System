import { BarChart3, Table2 } from 'lucide-react';
import { useId, useState } from 'react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  Tooltip,
  type TooltipContentProps,
  type TooltipValueType,
  XAxis,
  YAxis,
} from 'recharts';
import type { Granularity, TimeSeries } from '../../../api/types.ts';
import { Button } from '../../../components/ui/Button.tsx';
import { Card, CardHeader } from '../../../components/ui/Card.tsx';
import { Skeleton } from '../../../components/ui/Skeleton.tsx';
import { cn } from '../../../lib/cn.ts';
import { formatCalendarDate, formatNumber } from '../../../lib/format.ts';

// Chart chrome from the design tokens: hairline grid one step off the surface, muted axis.
const SERIES = 'var(--color-chart)';
const GRID = 'var(--color-chart-grid)';
const AXIS_TEXT = 'var(--color-chart-axis)';
const CROSSHAIR = 'var(--color-line-strong)';
const SURFACE = 'var(--color-surface)';
const PLOT_HEIGHT = 232; // includes the x-axis band

interface TrendChartProps {
  title: string;
  description: string;
  /** What one point counts, for the tooltip and table header, e.g. "New customers". */
  valueLabel: string;
  series: TimeSeries | undefined;
  granularity: Granularity | undefined;
  /** The data shown is from the previous selection while the new one loads. */
  stale?: boolean;
}

/**
 * One series over time, as an area chart with a crosshair tooltip. A toggle swaps it for a
 * table of the same numbers, so no value is only reachable by hovering.
 */
export function TrendChart({
  title,
  description,
  valueLabel,
  series,
  granularity,
  stale,
}: TrendChartProps) {
  const [showTable, setShowTable] = useState(false);
  const titleId = useId();
  const gradientId = `trend-fill-${titleId.replace(/[^a-zA-Z0-9_-]/g, '')}`; // safe in url(#…)
  const label = (bucket: string) => formatCalendarDate(bucket, granularity);
  const total = series?.reduce((sum, point) => sum + point.count, 0);

  return (
    <Card aria-labelledby={titleId}>
      <CardHeader
        titleId={titleId}
        title={title}
        description={
          total === undefined ? description : `${description} · ${formatNumber(total)} in total`
        }
        action={
          series && (
            <Button size="xs" variant="ghost" onClick={() => setShowTable((s) => !s)}>
              {showTable ? (
                <BarChart3 aria-hidden className="size-3.5" />
              ) : (
                <Table2 aria-hidden className="size-3.5" />
              )}
              {showTable ? 'Show chart' : 'Show table'}
            </Button>
          )
        }
      />
      <div className={cn('px-1.5 pt-3 pb-2 transition-opacity', stale && 'opacity-60')}>
        {!series ? (
          <Skeleton className="mx-2.5 mb-1 h-[224px]" />
        ) : showTable ? (
          <div className="animate-fade-in scrollbar-thin max-h-[232px] overflow-y-auto px-2.5">
            <table className="w-full text-sm">
              <caption className="sr-only">{title}</caption>
              <thead>
                <tr className="border-b border-line text-left text-xs text-fg-muted">
                  <th scope="col" className="py-2 font-medium">
                    {granularity === 'month' ? 'Month' : granularity === 'week' ? 'Week of' : 'Day'}
                  </th>
                  <th scope="col" className="py-2 text-right font-medium">
                    {valueLabel}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {series.map((point) => (
                  <tr key={point.bucket}>
                    <td className="py-1.5 text-fg-muted">{label(point.bucket)}</td>
                    <td className="py-1.5 text-right font-medium text-fg tabular-nums">
                      {formatNumber(point.count)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div
            className="animate-fade-in"
            role="img"
            aria-label={`${title}: ${description}. Use "Show table" for the values.`}
          >
            <AreaChart
              responsive
              data={series}
              style={{ width: '100%', height: PLOT_HEIGHT }}
              margin={{ top: 8, right: 16, bottom: 0, left: 0 }}
            >
              <defs>
                <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={SERIES} stopOpacity={0.14} />
                  <stop offset="100%" stopColor={SERIES} stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid vertical={false} stroke={GRID} />
              <XAxis
                dataKey="bucket"
                tickFormatter={label}
                tick={{ fill: AXIS_TEXT, fontSize: 11 }}
                tickLine={false}
                axisLine={{ stroke: GRID }}
                minTickGap={24}
                tickMargin={8}
              />
              <YAxis
                allowDecimals={false}
                tick={{ fill: AXIS_TEXT, fontSize: 11 }}
                tickLine={false}
                axisLine={false}
                width={36}
                tickFormatter={(v: number) => formatNumber(v)}
              />
              <Tooltip
                cursor={{ stroke: CROSSHAIR, strokeWidth: 1 }}
                content={(props) => (
                  <ChartTooltip {...props} valueLabel={valueLabel} format={label} />
                )}
              />
              <Area
                // Straight segments: these are whole-number counts per day/week/month, and a
                // smoothed curve would suggest values between them that don't exist.
                type="linear"
                dataKey="count"
                name={valueLabel}
                stroke={SERIES}
                strokeWidth={2}
                fill={`url(#${gradientId})`}
                dot={false}
                activeDot={{ r: 4, fill: SERIES, stroke: SURFACE, strokeWidth: 2 }}
                isAnimationActive={false}
              />
            </AreaChart>
          </div>
        )}
      </div>
    </Card>
  );
}

/** Value first (what the reader came for), then the date. */
function ChartTooltip({
  active,
  payload,
  label,
  valueLabel,
  format,
}: TooltipContentProps<TooltipValueType, string | number> & {
  valueLabel: string;
  format: (bucket: string) => string;
}) {
  const point = payload?.[0];
  if (!active || !point || typeof label !== 'string') return null;
  return (
    <div className="rounded-lg bg-surface px-3 py-2 text-sm shadow-popover">
      <div className="flex items-center gap-2">
        <span aria-hidden className="h-0.5 w-3 rounded-full bg-chart" />
        <span className="font-semibold text-fg tabular-nums">
          {formatNumber(Number(point.value ?? 0))}
        </span>
        <span className="text-fg-muted">{valueLabel.toLowerCase()}</span>
      </div>
      <p className="mt-0.5 text-xs text-fg-subtle">{format(label)}</p>
    </div>
  );
}
