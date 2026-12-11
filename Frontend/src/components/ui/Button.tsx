import type { ComponentProps } from 'react';
import { cn } from '../../lib/cn.ts';

type Variant = 'primary' | 'accent' | 'secondary' | 'ghost' | 'danger';
type Size = 'xs' | 'sm' | 'md';

const VARIANTS: Record<Variant, string> = {
  /** The one main action on a page or dialog. */
  primary: 'bg-ink text-white shadow-xs hover:bg-ink-hover',
  /** A highlighted action that isn't the page's main one (rare). */
  accent: 'bg-accent text-white shadow-xs hover:bg-accent-hover',
  secondary:
    'border border-line-strong bg-surface text-fg shadow-xs hover:bg-surface-subtle hover:border-fg-faint',
  ghost: 'text-fg-muted hover:bg-surface-muted hover:text-fg',
  danger:
    'border border-danger-line bg-surface text-danger shadow-xs hover:bg-danger-soft hover:border-danger',
};

const SIZES: Record<Size, string> = {
  xs: 'h-7 gap-1 rounded-md px-2 text-xs',
  sm: 'h-8 gap-1.5 rounded-lg px-2.5 text-sm',
  md: 'h-9 gap-2 rounded-lg px-3.5 text-sm',
};

export interface ButtonProps extends ComponentProps<'button'> {
  variant?: Variant;
  size?: Size;
}

export function Button({
  variant = 'secondary',
  size = 'md',
  type = 'button',
  className,
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      className={cn(
        'inline-flex items-center justify-center font-medium whitespace-nowrap transition-[color,background-color,border-color,box-shadow,transform] duration-150 active:scale-[0.97] disabled:pointer-events-none disabled:opacity-50 [&_svg]:shrink-0',
        VARIANTS[variant],
        SIZES[size],
        className,
      )}
      {...props}
    />
  );
}

interface IconButtonProps extends Omit<ComponentProps<'button'>, 'aria-label'> {
  /** The accessible name, also shown as a native tooltip. */
  label: string;
  size?: 'sm' | 'md';
  tone?: 'neutral' | 'danger';
}

/** A square, icon-only button. The label names it for assistive tech and on hover. */
export function IconButton({
  label,
  size = 'md',
  tone = 'neutral',
  type = 'button',
  className,
  ...props
}: IconButtonProps) {
  return (
    <button
      type={type}
      aria-label={label}
      title={label}
      className={cn(
        'inline-flex shrink-0 items-center justify-center rounded-md text-fg-subtle transition-[color,background-color,transform] duration-150 active:scale-90 disabled:pointer-events-none disabled:opacity-50',
        size === 'sm' ? 'size-7' : 'size-8',
        tone === 'danger'
          ? 'hover:bg-danger-soft hover:text-danger'
          : 'hover:bg-surface-muted hover:text-fg',
        className,
      )}
      {...props}
    />
  );
}
