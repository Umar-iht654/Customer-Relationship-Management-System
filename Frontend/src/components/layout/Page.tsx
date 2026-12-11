import { ChevronRight } from 'lucide-react';
import { Fragment, type ReactNode } from 'react';
import { Link, type To } from 'react-router';
import { cn } from '../../lib/cn.ts';

export interface Crumb {
  label: string;
  to: To;
}

interface PageHeaderProps {
  title: ReactNode;
  /** The title is the page's h1, unless the page renders its own (a record's name). */
  titleAs?: 'h1' | 'span';
  icon?: ReactNode;
  /** Shown after the title (a count, a one-line summary). */
  description?: ReactNode;
  /** Parent pages, linked, shown before the title. */
  breadcrumbs?: Crumb[];
  /** Controls for the whole page, on the right. */
  actions?: ReactNode;
}

/**
 * The bar across the top of every signed-in page: where you are (breadcrumbs, title) and
 * what you can do (actions). It sticks to the top on desktop as the page scrolls.
 */
export function PageHeader({
  title,
  titleAs: Title = 'h1',
  icon,
  description,
  breadcrumbs,
  actions,
}: PageHeaderProps) {
  return (
    <header className="z-20 border-b border-line bg-surface/90 backdrop-blur-md lg:sticky lg:top-0">
      <div className="flex min-h-13 flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 py-2.5 sm:px-6">
        <div className="flex min-w-0 items-center gap-2">
          {breadcrumbs && breadcrumbs.length > 0 && (
            <nav aria-label="Breadcrumb" className="flex min-w-0 items-center gap-1 text-sm">
              {breadcrumbs.map((crumb) => (
                <Fragment key={crumb.label}>
                  <Link
                    to={crumb.to}
                    className="truncate rounded-md px-1.5 py-0.5 font-medium text-fg-muted transition-colors hover:bg-surface-muted hover:text-fg"
                  >
                    {crumb.label}
                  </Link>
                  <ChevronRight aria-hidden className="size-3.5 shrink-0 text-fg-faint" />
                </Fragment>
              ))}
            </nav>
          )}
          {icon && (
            <span className="flex size-6 shrink-0 items-center justify-center rounded-md border border-line bg-surface text-fg-muted shadow-xs [&_svg]:size-3.5">
              {icon}
            </span>
          )}
          <div className="flex min-w-0 flex-wrap items-baseline gap-x-2">
            <Title
              className={cn(
                'truncate font-semibold tracking-tight text-fg',
                Title === 'h1' ? 'text-base' : 'px-1.5 text-sm',
              )}
            >
              {title}
            </Title>
            {description && (
              <>
                <span aria-hidden className="hidden text-fg-faint sm:inline">
                  ·
                </span>
                <p className="truncate text-sm text-fg-subtle">{description}</p>
              </>
            )}
          </div>
        </div>
        {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
      </div>
    </header>
  );
}

/** The padded content area below the page header. */
export function PageBody({ className, children }: { className?: string; children: ReactNode }) {
  return <div className={cn('px-4 py-5 sm:px-6 lg:py-6', className)}>{children}</div>;
}
