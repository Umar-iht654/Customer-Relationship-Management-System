import { type RefObject, useEffect, useRef } from 'react';

/**
 * The open modals, oldest first. Only the topmost one reacts to keys, so a modal opened over
 * another (the command palette over a dialog, a confirmation over a form) closes on Escape
 * without closing the one beneath, and traps Tab within itself.
 */
const openModals: symbol[] = [];

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

/**
 * Behaviour shared by modal surfaces (dialogs, the mobile navigation drawer):
 * - moves focus inside on open (to `initialFocus`, or the first focusable element),
 * - keeps Tab / Shift+Tab inside, and closes on Escape (only the topmost modal, when stacked),
 * - stops the page behind from scrolling,
 * - returns focus to whatever had it before, on close.
 */
export function useModal(
  container: RefObject<HTMLElement | null>,
  onClose: () => void,
  initialFocus?: RefObject<HTMLElement | null>,
) {
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  });

  useEffect(() => {
    const id = Symbol('modal');
    openModals.push(id);
    const previouslyFocused = document.activeElement as HTMLElement | null;
    const target =
      initialFocus?.current ?? container.current?.querySelector<HTMLElement>(FOCUSABLE);
    target?.focus();

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (event: KeyboardEvent) => {
      if (openModals.at(-1) !== id) return; // a modal above this one handles it
      if (event.key === 'Escape') {
        event.stopPropagation();
        onCloseRef.current();
      }
      if (event.key === 'Tab' && container.current) trapFocus(event, container.current);
    };
    document.addEventListener('keydown', onKeyDown);

    return () => {
      openModals.splice(openModals.indexOf(id), 1);
      document.body.style.overflow = previousOverflow;
      document.removeEventListener('keydown', onKeyDown);
      if (previouslyFocused?.isConnected) previouslyFocused.focus();
    };
    // Runs once per opening: the refs are stable and onClose is read through a ref.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
}

/** Keeps Tab and Shift+Tab cycling inside `container`. */
function trapFocus(event: KeyboardEvent, container: HTMLElement) {
  const focusable = container.querySelectorAll<HTMLElement>(FOCUSABLE);
  const first = focusable[0];
  const last = focusable[focusable.length - 1];
  if (!first || !last) return;
  if (!container.contains(document.activeElement)) {
    event.preventDefault();
    first.focus();
  } else if (event.shiftKey && document.activeElement === first) {
    event.preventDefault();
    last.focus();
  } else if (!event.shiftKey && document.activeElement === last) {
    event.preventDefault();
    first.focus();
  }
}
