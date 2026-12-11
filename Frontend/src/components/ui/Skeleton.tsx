import { cn } from '../../lib/cn.ts';

/** A placeholder block shown while the first load of a section is in flight. */
export function Skeleton({ className }: { className?: string }) {
  return <div aria-hidden className={cn('animate-pulse rounded-md bg-surface-muted', className)} />;
}
