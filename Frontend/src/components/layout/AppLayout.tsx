import { Menu, Search, X } from 'lucide-react';
import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { Outlet, useLocation } from 'react-router';
import { useSession } from '../../features/auth/hooks.ts';
import { cn } from '../../lib/cn.ts';
import { useModal } from '../ui/useModal.ts';
import { BrandMark } from './BrandMark.tsx';
import { CommandPalette } from './CommandPalette.tsx';
import { Sidebar } from './Sidebar.tsx';
import { useSidebarCollapsed } from './useSidebarCollapsed.ts';

// These forms are only needed when "Add customer" / "Add reminder" is picked from the
// command palette.
const CustomerFormDialog = lazy(async () => ({
  default: (await import('../../features/customers/CustomerFormDialog.tsx')).CustomerFormDialog,
}));
const ReminderFormDialog = lazy(async () => ({
  default: (await import('../../features/reminders/ReminderFormDialog.tsx')).ReminderFormDialog,
}));
const browserTimeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;

/**
 * Shell for signed-in pages. From the `lg` breakpoint a light sidebar sits on the left and
 * can be collapsed to icons; below it, a top bar opens the same navigation in a drawer.
 * ⌘K / Ctrl+K opens the command palette from anywhere.
 */
export function AppLayout() {
  const [collapsed, toggleCollapsed] = useSidebarCollapsed();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [creatingCustomer, setCreatingCustomer] = useState(false);
  const [creatingReminder, setCreatingReminder] = useState(false);
  const timeZone = useSession().data?.timezone ?? browserTimeZone;
  const { pathname, search } = useLocation();
  const menuButton = useRef<HTMLButtonElement>(null);

  // Navigating from the drawer closes it. (Adjusting state during render, not in an
  // effect, so the closed drawer never paints over the new page.) The query counts too:
  // the pipeline links only change the customer list's filters.
  const location = pathname + search;
  const [lastLocation, setLastLocation] = useState(location);
  if (location !== lastLocation) {
    setLastLocation(location);
    setDrawerOpen(false);
  }

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setPaletteOpen((open) => !open);
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, []);

  const openPalette = () => {
    setDrawerOpen(false);
    setPaletteOpen(true);
  };

  return (
    <div className="flex min-h-screen bg-surface">
      {/* Desktop sidebar */}
      <aside
        className={cn(
          'sticky top-0 z-30 hidden h-screen shrink-0 border-r border-line transition-[width] duration-200 lg:block',
          collapsed ? 'w-14' : 'w-60',
        )}
      >
        <Sidebar
          collapsed={collapsed}
          onToggleCollapsed={toggleCollapsed}
          onOpenSearch={openPalette}
        />
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        {/* Mobile top bar */}
        <header className="sticky top-0 z-30 flex h-13 items-center gap-2 border-b border-line bg-surface/90 px-3 backdrop-blur-md lg:hidden">
          <button
            ref={menuButton}
            type="button"
            onClick={() => setDrawerOpen(true)}
            aria-label="Open menu"
            aria-expanded={drawerOpen}
            aria-controls="mobile-navigation"
            className="flex size-9 items-center justify-center rounded-lg text-fg-muted hover:bg-surface-muted hover:text-fg"
          >
            <Menu aria-hidden className="size-5" />
          </button>
          <BrandMark />
          <button
            type="button"
            onClick={openPalette}
            aria-label="Search"
            className="ml-auto flex size-9 items-center justify-center rounded-lg text-fg-muted hover:bg-surface-muted hover:text-fg"
          >
            <Search aria-hidden className="size-[18px]" />
          </button>
        </header>

        {/* Keyed by path, so each page (not filter changes) fades in on arrival. */}
        <main key={pathname} className="animate-page-in min-w-0 flex-1">
          <Outlet />
        </main>
      </div>

      {drawerOpen && (
        <MobileDrawer
          onOpenSearch={openPalette}
          onClose={() => {
            setDrawerOpen(false);
            menuButton.current?.focus();
          }}
        />
      )}

      {paletteOpen && (
        <CommandPalette
          onClose={() => setPaletteOpen(false)}
          onCreateCustomer={() => setCreatingCustomer(true)}
          onCreateReminder={() => setCreatingReminder(true)}
        />
      )}

      {creatingCustomer && (
        <Suspense fallback={null}>
          <CustomerFormDialog onClose={() => setCreatingCustomer(false)} />
        </Suspense>
      )}

      {creatingReminder && (
        <Suspense fallback={null}>
          <ReminderFormDialog timeZone={timeZone} onClose={() => setCreatingReminder(false)} />
        </Suspense>
      )}
    </div>
  );
}

function MobileDrawer({
  onClose,
  onOpenSearch,
}: {
  onClose: () => void;
  onOpenSearch: () => void;
}) {
  const panel = useRef<HTMLDivElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);
  useModal(panel, onClose, closeButton);

  return (
    <div className="fixed inset-0 z-40 lg:hidden">
      <div aria-hidden onClick={onClose} className="animate-fade-in absolute inset-0 bg-fg/30" />
      <div
        ref={panel}
        id="mobile-navigation"
        role="dialog"
        aria-modal="true"
        aria-label="Navigation"
        className="animate-drawer-in relative h-full w-72 max-w-[85vw] border-r border-line shadow-popover"
      >
        <Sidebar onOpenSearch={onOpenSearch} inDrawer />
        <button
          ref={closeButton}
          type="button"
          onClick={onClose}
          aria-label="Close menu"
          className="absolute top-2.5 right-2.5 flex size-8 items-center justify-center rounded-md text-fg-subtle hover:bg-surface-muted hover:text-fg"
        >
          <X aria-hidden className="size-4" />
        </button>
      </div>
    </div>
  );
}
