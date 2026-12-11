import { cn } from '../../lib/cn.ts';
import { initials } from '../../lib/format.ts';

interface AvatarProps {
  name: string;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

/** Initials in a tinted circle. Decorative: the name is always shown next to it. */
export function Avatar({ name, size = 'md', className }: AvatarProps) {
  return (
    <span
      aria-hidden
      className={cn(
        'inline-flex shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-blue-100 to-violet-100 font-semibold text-blue-700',
        size === 'sm' ? 'size-8 text-xs' : size === 'lg' ? 'size-14 text-lg' : 'size-9 text-sm',
        className,
      )}
    >
      {initials(name) || '?'}
    </span>
  );
}
