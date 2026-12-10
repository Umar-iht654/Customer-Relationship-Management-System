import { getErrorMessage } from '../../api/errors.ts';

interface ErrorStateProps {
  error: unknown;
  title?: string;
  onRetry?: () => void;
}

export function ErrorState({ error, title = 'Something went wrong', onRetry }: ErrorStateProps) {
  return (
    <div role="alert" className="rounded-2xl border border-red-900/60 bg-red-950/40 p-6">
      <h2 className="font-semibold text-red-200">{title}</h2>
      <p className="mt-2 text-sm text-red-300">{getErrorMessage(error)}</p>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="mt-4 rounded-lg bg-red-500/20 px-4 py-2 text-sm font-medium text-red-100 hover:bg-red-500/30"
        >
          Try again
        </button>
      )}
    </div>
  );
}
