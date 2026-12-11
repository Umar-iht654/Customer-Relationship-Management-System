import type { HTMLAttributes, ReactNode } from 'react';
import { cn } from '../../lib/cn.ts';

/** A bordered panel: the container for a self-contained block of content. */
export function Card({ className, ...props }: HTMLAttributes<HTMLElement>) {
  return (
    <section
      className={cn('rounded-xl border border-line bg-surface shadow-panel', className)}
      {...props}
    />
  );
}

interface CardHeaderProps {
  title: ReactNode;
  description?: ReactNode;
  action?: ReactNode;
  /** id for the heading, so the card can be labelled by it (aria-labelledby). */
  titleId?: string;
  /** An icon before the title. */
  icon?: ReactNode;
  /** Draws a line under the header (for headers above lists and tables). */
  divided?: boolean;
}

export function CardHeader({
  title,
  description,
  action,
  titleId,
  icon,
  divided,
}: CardHeaderProps) {
  return (
    <div
      className={cn(
        'flex min-h-12 items-start justify-between gap-4 px-4 pt-3.5',
        divided && 'border-b border-line pb-3',
      )}
    >
      <div className="flex min-w-0 items-start gap-2">
        {icon && <span className="mt-0.5 shrink-0 text-fg-subtle [&_svg]:size-4">{icon}</span>}
        <div className="min-w-0">
          <h2 id={titleId} className="text-sm font-semibold text-fg">
            {title}
          </h2>
          {description && <p className="mt-0.5 text-xs text-fg-subtle">{description}</p>}
        </div>
      </div>
      {action && <div className="-mt-0.5 flex shrink-0 items-center gap-1">{action}</div>}
    </div>
  );
}
