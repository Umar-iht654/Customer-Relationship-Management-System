import { AlertTriangle, RotateCw } from 'lucide-react';
import { getErrorMessage } from '../../api/errors.ts';
import { Button } from '../ui/Button.tsx';

interface ErrorStateProps {
  error: unknown;
  title?: string;
  onRetry?: () => void;
}

export function ErrorState({ error, title = 'Something went wrong', onRetry }: ErrorStateProps) {
  return (
    <div
      role="alert"
      className="flex flex-col gap-3 rounded-xl border border-danger-line bg-danger-soft p-4 sm:flex-row sm:items-center"
    >
      <AlertTriangle aria-hidden className="size-5 shrink-0 text-danger" />
      <div className="min-w-0 flex-1">
        <h2 className="text-sm font-semibold text-fg">{title}</h2>
        <p className="mt-0.5 text-sm text-fg-muted">{getErrorMessage(error)}</p>
      </div>
      {onRetry && (
        <Button size="sm" onClick={onRetry} className="self-start sm:self-center">
          <RotateCw aria-hidden className="size-3.5" />
          Try again
        </Button>
      )}
    </div>
  );
}
