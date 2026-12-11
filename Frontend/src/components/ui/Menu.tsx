import {
  type ComponentProps,
  createContext,
  type KeyboardEvent,
  type RefObject,
  type ReactNode,
  useContext,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import { createPortal } from 'react-dom';
import { Link, type LinkProps } from 'react-router';
import { cn } from '../../lib/cn.ts';

const MenuContext = createContext<{ close: (restoreFocus?: boolean) => void } | null>(null);

interface TriggerProps {
  ref: RefObject<HTMLButtonElement | null>;
  id: string;
  'aria-haspopup': 'menu';
  'aria-expanded': boolean;
  'aria-controls': string | undefined;
  onClick: () => void;
  onKeyDown: (event: KeyboardEvent<HTMLButtonElement>) => void;
}

interface MenuProps {
  /** Renders the button that opens the menu; spread the props onto a <button>. */
  trigger: (props: TriggerProps, open: boolean) => ReactNode;
  /** Accessible name of the menu itself. */
  label: string;
  children: ReactNode;
  /** Where the menu opens, relative to the trigger. */
  placement?: 'bottom-start' | 'bottom-end' | 'right-start' | 'top-start';
  /** Make the panel as wide as the trigger (e.g. a full-width account switcher). */
  matchTriggerWidth?: boolean;
  /** Classes for the menu panel. */
  className?: string;
  /** Classes for the element wrapping the trigger (e.g. `w-full`). */
  wrapperClassName?: string;
}

const GAP = 4;
const EDGE = 8; // keep this far from the window's edges

/**
 * Where the panel goes, in viewport coordinates. The panel is `position: fixed`, so no
 * scrolling container (a board column, the sidebar) can clip it. A "bottom" placement opens
 * upwards when there isn't room below but there is above; everything is kept on screen.
 */
function placePanel(
  trigger: DOMRect,
  panel: { width: number; height: number },
  placement: NonNullable<MenuProps['placement']>,
): { top: number; left: number } {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  let top: number;
  let left: number;
  if (placement === 'right-start') {
    top = trigger.top;
    left = trigger.right + 2 * GAP;
  } else {
    const below = trigger.bottom + GAP;
    const above = trigger.top - GAP - panel.height;
    const fitsBelow = below + panel.height <= vh - EDGE;
    top =
      placement === 'top-start'
        ? above >= EDGE
          ? above
          : below
        : fitsBelow || above < EDGE
          ? below
          : above;
    left = placement === 'bottom-end' ? trigger.right - panel.width : trigger.left;
  }
  return {
    top: Math.max(EDGE, Math.min(top, vh - EDGE - panel.height)),
    left: Math.max(EDGE, Math.min(left, vw - EDGE - panel.width)),
  };
}

const ITEM_SELECTOR = '[role="menuitem"]:not([aria-disabled="true"])';

/**
 * A menu button (WAI-ARIA pattern): opens on click, Enter, Space or Arrow keys, moves focus
 * between items with the arrows/Home/End, and closes on Escape, Tab, selection, or a click
 * outside, returning focus to the trigger where that makes sense.
 */
export function Menu({
  trigger,
  label,
  children,
  placement = 'bottom-start',
  matchTriggerWidth = false,
  className,
  wrapperClassName,
}: MenuProps) {
  const [open, setOpen] = useState(false);
  const [position, setPosition] = useState<{ top: number; left: number; width?: number }>();
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const wrapperRef = useRef<HTMLDivElement>(null);
  const focusOnOpen = useRef<'first' | 'last'>('first');
  const triggerId = useId();
  const menuId = useId();

  const close = (restoreFocus = true) => {
    setOpen(false);
    if (restoreFocus) triggerRef.current?.focus();
  };

  // Position the panel next to its trigger before it paints (so it never flickers).
  useLayoutEffect(() => {
    if (!open) return; // closed: nothing rendered (reopening is placed again before paint)
    const trigger = triggerRef.current?.getBoundingClientRect();
    const panel = menuRef.current;
    if (!trigger || !panel) return;
    const width = matchTriggerWidth ? trigger.width : undefined;
    const size = { width: width ?? panel.offsetWidth, height: panel.offsetHeight };
    setPosition({ ...placePanel(trigger, size, placement), width });
  }, [open, placement, matchTriggerWidth]);

  // The panel is fixed in the window, so it would drift from its trigger if anything
  // scrolled or resized underneath it: close instead, as native menus do.
  useEffect(() => {
    if (!open) return;
    const onMove = (event: Event) => {
      if (event.target instanceof Node && menuRef.current?.contains(event.target)) return;
      setOpen(false);
    };
    window.addEventListener('scroll', onMove, true);
    window.addEventListener('resize', onMove);
    return () => {
      window.removeEventListener('scroll', onMove, true);
      window.removeEventListener('resize', onMove);
    };
  }, [open]);

  // Focus an item once the menu has rendered.
  useEffect(() => {
    if (!open) return;
    const items = menuRef.current?.querySelectorAll<HTMLElement>(ITEM_SELECTOR);
    (focusOnOpen.current === 'last' ? items?.[items.length - 1] : items?.[0])?.focus();
  }, [open]);

  // A click anywhere else closes the menu (without stealing focus from what was clicked).
  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target as Node;
      // The panel is portalled out of the wrapper, so check both.
      if (!wrapperRef.current?.contains(target) && !menuRef.current?.contains(target)) {
        setOpen(false);
      }
    };
    document.addEventListener('pointerdown', onPointerDown);
    return () => document.removeEventListener('pointerdown', onPointerDown);
  }, [open]);

  const openWith = (focus: 'first' | 'last') => {
    focusOnOpen.current = focus;
    setOpen(true);
  };

  const onTriggerKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      openWith('first');
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      openWith('last');
    }
  };

  const onMenuKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const items = Array.from(menuRef.current?.querySelectorAll<HTMLElement>(ITEM_SELECTOR) ?? []);
    const index = items.indexOf(document.activeElement as HTMLElement);
    const focusAt = (i: number) => items[(i + items.length) % items.length]?.focus();
    switch (event.key) {
      case 'ArrowDown':
        event.preventDefault();
        focusAt(index + 1);
        break;
      case 'ArrowUp':
        event.preventDefault();
        focusAt(index - 1);
        break;
      case 'Home':
        event.preventDefault();
        focusAt(0);
        break;
      case 'End':
        event.preventDefault();
        focusAt(items.length - 1);
        break;
      case 'Escape':
        event.preventDefault();
        event.stopPropagation();
        close();
        break;
      case 'Tab':
        close(false);
        break;
    }
  };

  return (
    <div ref={wrapperRef} className={cn('relative', wrapperClassName)}>
      {trigger(
        {
          ref: triggerRef,
          id: triggerId,
          'aria-haspopup': 'menu',
          'aria-expanded': open,
          'aria-controls': open ? menuId : undefined,
          onClick: () => (open ? close(false) : openWith('first')),
          onKeyDown: onTriggerKeyDown,
        },
        open,
      )}
      {open &&
        // Portalled to <body>: a transformed or scrolling ancestor (an animated card in a
        // board column) would otherwise clip it or become its positioning container.
        createPortal(
          <MenuContext value={{ close }}>
            <div
              ref={menuRef}
              id={menuId}
              role="menu"
              aria-label={label}
              onKeyDown={onMenuKeyDown}
              style={
                position
                  ? { top: position.top, left: position.left, width: position.width }
                  : { top: 0, left: 0, visibility: 'hidden' } // measured, then placed
              }
              className={cn(
                'animate-pop-in fixed z-50 min-w-56 rounded-lg bg-surface p-1 shadow-popover',
                className,
              )}
            >
              {children}
            </div>
          </MenuContext>,
          document.body,
        )}
    </div>
  );
}

const itemClass =
  'flex h-8 w-full cursor-default items-center gap-2 rounded-md px-2 text-left text-sm text-fg outline-none select-none focus:bg-surface-muted hover:bg-surface-muted [&_svg]:size-4 [&_svg]:shrink-0 [&_svg]:text-fg-subtle';

interface MenuItemProps extends Omit<ComponentProps<'button'>, 'onSelect' | 'role'> {
  onSelect: () => void;
  /** Shown on the right, e.g. a shortcut. */
  hint?: ReactNode;
  tone?: 'neutral' | 'danger';
}

export function MenuItem({ onSelect, hint, tone, children, className, ...props }: MenuItemProps) {
  const menu = useContext(MenuContext);
  return (
    <button
      type="button"
      role="menuitem"
      tabIndex={-1}
      onClick={() => {
        menu?.close(false);
        onSelect();
      }}
      className={cn(itemClass, tone === 'danger' && 'text-danger [&_svg]:text-danger', className)}
      {...props}
    >
      {children}
      {hint && <span className="ml-auto pl-4 text-xs text-fg-subtle">{hint}</span>}
    </button>
  );
}

export function MenuLink({ className, children, ...props }: LinkProps) {
  const menu = useContext(MenuContext);
  return (
    <Link
      role="menuitem"
      tabIndex={-1}
      onClick={() => menu?.close(false)}
      className={cn(itemClass, className)}
      {...props}
    >
      {children}
    </Link>
  );
}

export function MenuSeparator() {
  return <div role="separator" className="-mx-1 my-1 h-px bg-line" />;
}

/** A non-interactive block at the top of a menu (e.g. who is signed in). */
export function MenuHeader({ children }: { children: ReactNode }) {
  return <div className="px-2 pt-1.5 pb-2">{children}</div>;
}
