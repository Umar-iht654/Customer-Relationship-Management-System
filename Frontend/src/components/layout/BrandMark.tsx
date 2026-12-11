import { Handshake } from 'lucide-react';
import { cn } from '../../lib/cn.ts';

/** The product logo: a gradient tile, with the name unless `compact`. */
export function BrandMark({ compact = false, inverted = false }) {
  return (
    <span className="flex items-center gap-2.5">
      <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-blue-500 to-violet-600 shadow-md shadow-violet-900/30">
        <Handshake className="size-4.5 text-white" aria-hidden />
      </span>
      {!compact && (
        <span
          className={cn(
            'text-[15px] font-semibold tracking-tight',
            inverted ? 'text-white' : 'text-slate-900',
          )}
        >
          Mini CRM
        </span>
      )}
    </span>
  );
}
