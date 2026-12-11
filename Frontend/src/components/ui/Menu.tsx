import {
  type ComponentProps,
  createContext,
  type KeyboardEvent,
  type RefObject,
  type ReactNode,
  useContext,
  useEffect,
  useId,
  useRef,
  useState,
} from 'react';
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
  /** Classes for the menu panel. */
  className?: string;
  /** Classes for the element wrapping trigger and panel (e.g. `w-full`). */
  wrapperClassName?: string;
}

const PLACEMENTS = {
  'bottom-start': 'top-full left-0 mt-1',
  'bottom-end': 'top-full right-0 mt-1',
  'right-start': 'top-0 left-full ml-2',
  'top-start': 'bottom-full left-0 mb-1',
};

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
  className,
  wrapperClassName,
}: MenuProps) {
  const [open, setOpen] = useState(false);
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
      if (!wrapperRef.current?.contains(event.target as Node)) setOpen(false);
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
      {open && (
        <MenuContext value={{ close }}>
          <div
            ref={menuRef}
            id={menuId}
            role="menu"
            aria-label={label}
            onKeyDown={onMenuKeyDown}
            className={cn(
              'animate-pop-in absolute z-50 min-w-56 rounded-lg bg-surface p-1 shadow-popover',
              PLACEMENTS[placement],
              className,
            )}
          >
            {children}
          </div>
        </MenuContext>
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
