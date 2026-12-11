import type { ReactNode } from 'react';
import { cn } from '../../lib/cn.ts';

/**
 * Label/value pairs for a record's attributes, one per row: the label (with an optional
 * icon) on the left, the value on the right. Wraps to stacked rows in narrow containers.
 */
export function PropertyList({ children, className }: { children: ReactNode; className?: string }) {
  return <dl className={cn('divide-y divide-line', className)}>{children}</dl>;
}

interface PropertyProps {
  label: string;
  icon?: ReactNode;
  children: ReactNode;
}

export function Property({ label, icon, children }: PropertyProps) {
  return (
    <div className="grid min-h-10 grid-cols-[minmax(0,6.75rem)_minmax(0,1fr)] items-center gap-3 py-2">
      <dt className="flex min-w-0 items-center gap-2 text-sm text-fg-muted">
        {icon && <span className="shrink-0 text-fg-subtle [&_svg]:size-3.5">{icon}</span>}
        <span className="truncate">{label}</span>
      </dt>
      <dd className="min-w-0 text-sm text-fg">{children}</dd>
    </div>
  );
}

/** A placeholder value for an attribute that hasn't been filled in. */
export function EmptyValue({ children = 'Not added' }: { children?: ReactNode }) {
  return <span className="text-fg-faint">{children}</span>;
}
