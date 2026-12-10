interface LoadingStateProps {
  label?: string;
  fullPage?: boolean;
}

export function LoadingState({ label = 'Loading…', fullPage = false }: LoadingStateProps) {
  return (
    <div
      role="status"
      className={`flex items-center justify-center gap-3 text-slate-400 ${fullPage ? 'min-h-screen bg-slate-950' : 'py-12'}`}
    >
      <span className="size-4 animate-spin rounded-full border-2 border-slate-600 border-t-blue-400" />
      <span>{label}</span>
    </div>
  );
}
