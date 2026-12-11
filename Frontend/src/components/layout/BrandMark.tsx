import { cn } from '../../lib/cn.ts';

/**
 * The Kithbook mark: a book's spine with two pages fanning open, which together form a K.
 * The two pages (one white, one in the brand colour) also read as two people side by side:
 * "kith", the people you know. Same artwork as public/favicon.svg and public/brand/.
 */
export function BrandGlyph({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 32 32"
      aria-hidden
      className={cn('size-7 shrink-0 rounded-lg shadow-xs', className)}
    >
      <rect width="32" height="32" rx="8" className="fill-ink" />
      <rect x="8.5" y="7.5" width="3.6" height="17" rx="1.8" fill="#fff" />
      <path
        d="M13.4 15.6C13.4 11 16.9 7.5 21.5 7.5H23.6V8.6C23.6 12.5 20.4 15.6 16.5 15.6Z"
        fill="#fff"
      />
      <path
        d="M13.4 16.4H16.5C20.4 16.4 23.6 19.5 23.6 23.4V24.5H21.5C16.9 24.5 13.4 21 13.4 16.4Z"
        className="fill-brand"
      />
    </svg>
  );
}

/** "KithbookCRM": the name in full weight, the descriptor quieter, set tight as one word. */
export function Wordmark({ className }: { className?: string }) {
  return (
    <span className={cn('text-[15px] tracking-tight whitespace-nowrap', className)}>
      <span className="font-semibold text-fg">Kithbook</span>
      <span className="font-medium text-fg-subtle">CRM</span>
    </span>
  );
}

/** The product logo: the mark, with the wordmark unless `compact`. */
export function BrandMark({
  compact = false,
  className,
}: {
  compact?: boolean;
  className?: string;
}) {
  return (
    <span className={cn('flex items-center gap-2', className)}>
      <BrandGlyph />
      {!compact && <Wordmark />}
    </span>
  );
}
