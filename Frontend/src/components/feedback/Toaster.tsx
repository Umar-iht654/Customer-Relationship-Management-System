import { AlertTriangle, CheckCircle2, X, XCircle } from 'lucide-react';
import { type ReactNode, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { cn } from '../../lib/cn.ts';
import { type Toast, ToastContext, type ToastInput } from './toast.ts';

const DURATION_MS = { success: 5000, warning: 9000, error: 9000 } as const;
const ACTION_DURATION_MS = 9000; // long enough to reach an "Undo"

const TONES = {
  success: { icon: CheckCircle2, className: 'text-success' },
  warning: { icon: AlertTriangle, className: 'text-warning' },
  error: { icon: XCircle, className: 'text-danger' },
} as const;

/**
 * Provides `useToast()` and renders the notifications (bottom right, newest last).
 * Alt+N moves keyboard focus to the newest notification (so its "Undo" can be reached);
 * a focused or hovered notification doesn't time out.
 */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const nextId = useRef(0);
  const region = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (!event.altKey || event.ctrlKey || event.metaKey || event.code !== 'KeyN') return;
      const toastsShown = region.current?.querySelectorAll<HTMLElement>('[data-toast]');
      const newest = toastsShown?.[toastsShown.length - 1];
      if (!newest) return;
      event.preventDefault();
      // Its action if it has one ("Undo"), otherwise its dismiss button.
      newest.querySelector<HTMLElement>('button')?.focus();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, []);

  const dismiss = useCallback((id: number) => {
    setToasts((current) => current.filter((toast) => toast.id !== id));
  }, []);

  const show = useCallback((input: ToastInput) => {
    const id = nextId.current++;
    setToasts((current) => [...current.slice(-3), { tone: 'success', ...input, id }]);
  }, []);

  const value = useMemo(() => ({ show, dismiss }), [show, dismiss]);

  return (
    <ToastContext value={value}>
      {children}
      <div
        ref={region}
        role="region"
        aria-label="Notifications"
        aria-keyshortcuts="Alt+N"
        className="pointer-events-none fixed inset-x-4 bottom-4 z-[60] flex flex-col items-end gap-2 sm:right-6 sm:bottom-6 sm:left-auto sm:w-96"
      >
        {toasts.map((toast) => (
          <ToastItem key={toast.id} toast={toast} onDismiss={dismiss} />
        ))}
      </div>
    </ToastContext>
  );
}

function ToastItem({ toast, onDismiss }: { toast: Toast; onDismiss: (id: number) => void }) {
  const tone = toast.tone ?? 'success';
  const { icon: Icon, className } = TONES[tone];
  const [paused, setPaused] = useState(false);
  const close = () => onDismiss(toast.id);

  // `onDismiss` is stable, so this timer only restarts when the toast is paused / resumed,
  // not whenever another notification comes or goes.
  useEffect(() => {
    if (paused) return;
    const timer = setTimeout(
      () => onDismiss(toast.id),
      toast.action ? ACTION_DURATION_MS : DURATION_MS[tone],
    );
    return () => clearTimeout(timer);
  }, [paused, onDismiss, toast.id, toast.action, tone]);

  return (
    <div
      data-toast
      role={tone === 'error' ? 'alert' : 'status'}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
      className="animate-toast-in pointer-events-auto flex w-full items-start gap-3 rounded-xl bg-surface p-3.5 shadow-popover"
    >
      <Icon aria-hidden className={cn('mt-px size-[18px] shrink-0', className)} />
      <div className="min-w-0 flex-1">
        <p className="text-sm font-medium text-fg">{toast.title}</p>
        {toast.description && <p className="mt-1 text-sm text-fg-muted">{toast.description}</p>}
        {toast.action && (
          <button
            type="button"
            onClick={() => {
              toast.action?.onClick();
              close();
            }}
            className="mt-2 text-sm font-semibold text-accent-fg hover:text-accent-hover"
          >
            {toast.action.label}
          </button>
        )}
      </div>
      <button
        type="button"
        onClick={close}
        aria-label="Dismiss notification"
        className="-mt-1 -mr-1 flex size-7 shrink-0 items-center justify-center rounded-md text-fg-subtle hover:bg-surface-muted hover:text-fg"
      >
        <X aria-hidden className="size-4" />
      </button>
    </div>
  );
}
