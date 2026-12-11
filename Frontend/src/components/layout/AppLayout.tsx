import { Menu, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Outlet, useLocation } from 'react-router';
import { cn } from '../../lib/cn.ts';
import { BrandMark } from './BrandMark.tsx';
import { Sidebar } from './Sidebar.tsx';
import { useSidebarCollapsed } from './useSidebarCollapsed.ts';

/**
 * Shell for signed-in pages. From the `lg` breakpoint the sidebar is fixed on the left and
 * can be collapsed to icons; below it, a top bar opens the same navigation in a drawer.
 */
export function AppLayout() {
  const [collapsed, toggleCollapsed] = useSidebarCollapsed();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const { pathname } = useLocation();
  const menuButton = useRef<HTMLButtonElement>(null);

  // Navigating from the drawer closes it. (Adjusting state during render, not in an
  // effect, so the closed drawer never paints over the new page.)
  const [lastPathname, setLastPathname] = useState(pathname);
  if (pathname !== lastPathname) {
    setLastPathname(pathname);
    setDrawerOpen(false);
  }

  return (
    <div className="min-h-screen">
      {/* Desktop sidebar */}
      <aside
        className={cn(
          'fixed inset-y-0 left-0 z-30 hidden transition-[width] duration-200 lg:block',
          collapsed ? 'w-[72px]' : 'w-64',
        )}
      >
        <Sidebar collapsed={collapsed} onToggleCollapsed={toggleCollapsed} />
      </aside>

      {/* Mobile top bar */}
      <header className="sticky top-0 z-20 flex h-14 items-center gap-3 border-b border-slate-200 bg-white/90 px-4 backdrop-blur lg:hidden">
        <button
          ref={menuButton}
          type="button"
          onClick={() => setDrawerOpen(true)}
          aria-label="Open menu"
          aria-expanded={drawerOpen}
          aria-controls="mobile-navigation"
          className="-ml-1.5 flex size-9 items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100"
        >
          <Menu aria-hidden className="size-5" />
        </button>
        <BrandMark />
      </header>

      {drawerOpen && (
        <MobileDrawer
          onClose={() => {
            setDrawerOpen(false);
            menuButton.current?.focus();
          }}
        />
      )}

      <div
        className={cn('transition-[padding] duration-200', collapsed ? 'lg:pl-[72px]' : 'lg:pl-64')}
      >
        <main className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}

function MobileDrawer({ onClose }: { onClose: () => void }) {
  const panel = useRef<HTMLDivElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  });

  useEffect(() => {
    closeButton.current?.focus();
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden'; // the page behind shouldn't scroll
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onCloseRef.current();
      if (event.key === 'Tab' && panel.current) trapFocus(event, panel.current);
    };
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener('keydown', onKeyDown);
    };
  }, []);

  return (
    <div className="fixed inset-0 z-40 lg:hidden">
      <div
        aria-hidden
        onClick={onClose}
        className="animate-fade-in absolute inset-0 bg-slate-950/50 backdrop-blur-sm"
      />
      <div
        ref={panel}
        id="mobile-navigation"
        role="dialog"
        aria-modal="true"
        aria-label="Navigation"
        className="animate-drawer-in relative h-full w-72 max-w-[85vw] shadow-2xl"
      >
        <Sidebar />
        <button
          ref={closeButton}
          type="button"
          onClick={onClose}
          aria-label="Close menu"
          className="absolute top-3.5 right-3 flex size-9 items-center justify-center rounded-lg text-slate-400 hover:bg-white/5 hover:text-white"
        >
          <X aria-hidden className="size-5" />
        </button>
      </div>
    </div>
  );
}

/** Keeps Tab and Shift+Tab cycling inside `container` (it's a modal: the page is inert). */
function trapFocus(event: KeyboardEvent, container: HTMLElement) {
  const focusable = container.querySelectorAll<HTMLElement>(
    'a[href], button:not([disabled]), input, select, textarea, [tabindex]:not([tabindex="-1"])',
  );
  const first = focusable[0];
  const last = focusable[focusable.length - 1];
  if (!first || !last) return;
  if (event.shiftKey && document.activeElement === first) {
    event.preventDefault();
    last.focus();
  } else if (!event.shiftKey && document.activeElement === last) {
    event.preventDefault();
    first.focus();
  }
}
