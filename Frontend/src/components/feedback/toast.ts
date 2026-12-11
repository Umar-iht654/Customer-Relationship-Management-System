import { createContext, type ReactNode, use } from 'react';

export interface ToastInput {
  title: string;
  description?: ReactNode;
  tone?: 'success' | 'warning' | 'error';
  /** A follow-up the user can take, e.g. "Undo". */
  action?: { label: string; onClick: () => void };
}

export interface Toast extends ToastInput {
  id: number;
}

export const ToastContext = createContext<{
  show: (toast: ToastInput) => void;
  dismiss: (id: number) => void;
} | null>(null);

/** Shows a short-lived notification: `toast({ title: 'Customer added' })`. */
export function useToast() {
  const context = use(ToastContext);
  if (!context) throw new Error('useToast must be used inside <ToastProvider>');
  return context.show;
}
