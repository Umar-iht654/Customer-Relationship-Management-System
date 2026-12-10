import { NavLink, Outlet } from 'react-router';
import { useLogout, useSession } from '../../features/auth/hooks.ts';

const NAV_ITEMS = [
  { to: '/dashboard', label: 'Dashboard' },
  { to: '/customers', label: 'Customers' },
];

/** Shell for signed-in pages: navigation, the user's business and logout. */
export function AppLayout() {
  const { data: user } = useSession();
  const logout = useLogout();

  return (
    <div className="min-h-screen bg-slate-950 text-white">
      <header className="border-b border-slate-800 bg-slate-900/70">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-6 px-6 py-4">
          <nav className="flex items-center gap-2" aria-label="Main">
            <span className="mr-4 font-semibold">{user?.businessName ?? 'CRM'}</span>
            {NAV_ITEMS.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  `rounded-lg px-3 py-2 text-sm ${isActive ? 'bg-slate-800 text-white' : 'text-slate-400 hover:text-white'}`
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>
          <button
            type="button"
            onClick={() => logout.mutate()}
            disabled={logout.isPending}
            className="rounded-lg px-3 py-2 text-sm text-slate-400 hover:text-white disabled:opacity-60"
          >
            Log out
          </button>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-6 py-10">
        <Outlet />
      </main>
    </div>
  );
}
