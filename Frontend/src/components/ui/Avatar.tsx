import { cn } from '../../lib/cn.ts';
import { initials } from '../../lib/format.ts';

type Size = 'xs' | 'sm' | 'md' | 'lg' | 'xl';

interface AvatarProps {
  name: string;
  size?: Size;
  /** Square tiles stand for organisations (a workspace, a company); circles for people. */
  shape?: 'circle' | 'square';
  className?: string;
}

const SIZES: Record<Size, string> = {
  xs: 'size-5 text-[9px]',
  sm: 'size-6 text-[10px]',
  md: 'size-8 text-xs',
  lg: 'size-10 text-sm',
  xl: 'size-14 text-lg',
};

/**
 * Soft tints, picked from the name so a person keeps the same colour everywhere.
 * Decorative: the text label beside an avatar carries the meaning.
 */
const TINTS = [
  'bg-[#e6ecfd] text-[#2f4ac0]',
  'bg-[#e3f4ec] text-[#16704a]',
  'bg-[#fbeedd] text-[#94520a]',
  'bg-[#f4e6fb] text-[#7a3a9c]',
  'bg-[#fde7ea] text-[#b02b45]',
  'bg-[#e2f2f6] text-[#16697d]',
  'bg-[#eeeee9] text-[#52524c]',
  'bg-[#f0ebfd] text-[#5838c4]',
];

function tintFor(name: string): string {
  let hash = 0;
  for (const char of name) hash = (hash * 31 + char.charCodeAt(0)) | 0;
  return TINTS[Math.abs(hash) % TINTS.length]!;
}

export function Avatar({ name, size = 'md', shape = 'circle', className }: AvatarProps) {
  return (
    <span
      aria-hidden
      className={cn(
        'inline-flex shrink-0 items-center justify-center font-semibold tracking-tight select-none',
        shape === 'circle' ? 'rounded-full' : size === 'xl' ? 'rounded-xl' : 'rounded-md',
        SIZES[size],
        tintFor(name),
        className,
      )}
    >
      {initials(name) || '?'}
    </span>
  );
}
