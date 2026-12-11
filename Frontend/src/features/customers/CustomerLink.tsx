import type { ReactNode } from 'react';
import { Link, useLocation } from 'react-router';
import { cn } from '../../lib/cn.ts';

/**
 * A customer's name, linking to their profile. Remembers the current page (with its
 * filters) so the profile's "Back" link returns to it.
 */
export function CustomerLink({
  id,
  children,
  className,
}: {
  id: string;
  children: ReactNode;
  className?: string;
}) {
  const location = useLocation();
  return (
    <Link
      to={`/customers/${id}`}
      state={{ from: location }}
      className={cn('hover:text-accent-fg hover:underline hover:underline-offset-2', className)}
    >
      {children}
    </Link>
  );
}
