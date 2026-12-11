import { cn } from '../../lib/cn.ts';

interface LoadingStateProps {
  label?: string;
  fullPage?: boolean;
}

export function LoadingState({ label = 'Loading…', fullPage = false }: LoadingStateProps) {
  return (
    <div
      role="status"
      className={cn(
        'flex items-center justify-center gap-3 text-sm text-slate-500',
        fullPage ? 'min-h-screen bg-canvas' : 'py-12',
      )}
    >
      <span className="size-4 animate-spin rounded-full border-2 border-slate-300 border-t-blue-600" />
      <span>{label}</span>
    </div>
  );
}
