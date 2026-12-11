import type { ReactNode } from 'react';
import { cn } from '../../lib/cn.ts';

interface TooltipProps {
  children: ReactNode;
  side?: 'right' | 'top';
  className?: string;
}

/**
 * A CSS-only tooltip for icon-only controls. Place it inside the control, which needs the
 * `group relative` classes; it shows on hover and keyboard focus. Decorative (aria-hidden):
 * give the control its own accessible name.
 */
export function Tooltip({ children, side = 'right', className }: TooltipProps) {
  return (
    <span
      aria-hidden
      className={cn(
        'pointer-events-none absolute z-50 rounded-md bg-ink px-2 py-1 text-xs font-medium whitespace-nowrap text-white opacity-0 shadow-popover transition-opacity delay-75 group-hover:opacity-100 group-focus-visible:opacity-100',
        side === 'right' && 'top-1/2 left-full ml-2.5 -translate-y-1/2',
        side === 'top' && 'bottom-full left-1/2 mb-2 -translate-x-1/2',
        className,
      )}
    >
      {children}
    </span>
  );
}
