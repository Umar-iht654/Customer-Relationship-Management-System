import type { ComponentProps } from 'react';
import { cn } from '../../lib/cn.ts';

/**
 * Data table primitives. Dense rows, hairline grid, a quiet sticky header: built for
 * scanning many records. Use `numeric` on cells holding numbers so they right-align.
 */
export function Table({ className, ...props }: ComponentProps<'table'>) {
  return (
    <table
      className={cn('w-full border-separate border-spacing-0 text-sm', className)}
      {...props}
    />
  );
}

export function THead({
  className,
  sticky,
  ...props
}: ComponentProps<'thead'> & { sticky?: boolean }) {
  return (
    <thead
      className={cn(sticky && 'sticky top-0 z-10', '[&_th]:bg-surface-subtle', className)}
      {...props}
    />
  );
}

export function TH({ className, numeric, ...props }: ComponentProps<'th'> & { numeric?: boolean }) {
  return (
    <th
      scope="col"
      className={cn(
        'h-9 border-b border-line px-3 text-xs font-medium whitespace-nowrap text-fg-muted',
        numeric ? 'text-right' : 'text-left',
        className,
      )}
      {...props}
    />
  );
}

export function TR({ className, ...props }: ComponentProps<'tr'>) {
  return (
    <tr
      className={cn('group/row transition-colors hover:bg-surface-subtle', className)}
      {...props}
    />
  );
}

export function TD({ className, numeric, ...props }: ComponentProps<'td'> & { numeric?: boolean }) {
  return (
    <td
      className={cn(
        'h-11 border-b border-line px-3 text-fg',
        numeric && 'text-right tabular-nums',
        className,
      )}
      {...props}
    />
  );
}
