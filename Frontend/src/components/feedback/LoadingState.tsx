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
        'flex items-center justify-center gap-3 text-sm text-fg-muted',
        fullPage ? 'min-h-screen bg-surface-subtle' : 'py-12',
      )}
    >
      <span className="size-4 animate-spin rounded-full border-2 border-line-strong border-t-accent" />
      <span>{label}</span>
    </div>
  );
}
