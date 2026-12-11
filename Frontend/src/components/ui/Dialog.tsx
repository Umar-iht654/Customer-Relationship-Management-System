import { X } from 'lucide-react';
import { type ReactNode, type RefObject, useId, useRef } from 'react';
import { createPortal } from 'react-dom';
import { cn } from '../../lib/cn.ts';
import { useModal } from './useModal.ts';

interface DialogProps {
  title: string;
  description?: ReactNode;
  onClose: () => void;
  children: ReactNode;
  /** Footer buttons, right-aligned. */
  footer?: ReactNode;
  size?: 'sm' | 'lg';
  /** Element to focus on open; defaults to the first focusable element. */
  initialFocus?: RefObject<HTMLElement | null>;
  /** "alertdialog" for confirmations that interrupt the user. */
  role?: 'dialog' | 'alertdialog';
}

/**
 * A modal dialog. Render it conditionally: mounting opens it, unmounting closes it.
 * Closes on Escape and the close button; a backdrop click is ignored so a stray click
 * can't throw away a half-filled form.
 */
export function Dialog({
  title,
  description,
  onClose,
  children,
  footer,
  size = 'sm',
  initialFocus,
  role = 'dialog',
}: DialogProps) {
  const panel = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const descriptionId = useId();
  useModal(panel, onClose, initialFocus);

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-end justify-center p-0 sm:items-start sm:p-6 sm:pt-[12vh]">
      <div aria-hidden className="animate-fade-in absolute inset-0 bg-fg/30" />
      <div
        ref={panel}
        role={role}
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={description ? descriptionId : undefined}
        className={cn(
          'animate-sheet-in sm:animate-pop-in relative flex max-h-[92vh] w-full flex-col rounded-t-2xl bg-surface shadow-popover sm:max-h-[80vh] sm:rounded-xl',
          size === 'lg' ? 'sm:max-w-xl' : 'sm:max-w-md',
        )}
      >
        <div className="flex items-start justify-between gap-4 px-5 pt-4 pb-3">
          <div className="min-w-0">
            <h2 id={titleId} className="text-base font-semibold text-fg">
              {title}
            </h2>
            {description && (
              <p id={descriptionId} className="mt-0.5 text-sm text-fg-muted">
                {description}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="-mt-0.5 -mr-1.5 flex size-7 shrink-0 items-center justify-center rounded-md text-fg-subtle hover:bg-surface-muted hover:text-fg"
          >
            <X aria-hidden className="size-4" />
          </button>
        </div>
        <div className="overflow-y-auto px-5 pt-1 pb-5">{children}</div>
        {footer && (
          <div className="flex flex-col-reverse gap-2 rounded-b-xl border-t border-line bg-surface-subtle px-5 py-3 sm:flex-row sm:justify-end">
            {footer}
          </div>
        )}
      </div>
    </div>,
    document.body,
  );
}
