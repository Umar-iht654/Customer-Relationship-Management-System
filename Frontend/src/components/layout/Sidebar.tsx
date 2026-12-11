import { LogOut, PanelLeftClose, PanelLeftOpen } from 'lucide-react';
import { NavLink } from 'react-router';
import { useLogout, useSession } from '../../features/auth/hooks.ts';
import { cn } from '../../lib/cn.ts';
import { Avatar } from '../ui/Avatar.tsx';
import { BrandMark } from './BrandMark.tsx';
import { NAV_ITEMS } from './navigation.ts';

interface SidebarProps {
  /** Icons only (desktop). The labels become hover/focus tooltips and stay the links' names. */
  collapsed?: boolean;
  /** Shows the collapse button (desktop only). */
  onToggleCollapsed?: () => void;
}

/** A label that is visible when expanded, and a tooltip to the right when collapsed. */
function ItemLabel({ collapsed, children }: { collapsed: boolean; children: string }) {
  if (!collapsed) return <span className="truncate">{children}</span>;
  return (
    <span className="pointer-events-none absolute top-1/2 left-full z-50 ml-3 -translate-y-1/2 rounded-md bg-slate-900 px-2 py-1 text-xs font-medium whitespace-nowrap text-white opacity-0 shadow-lg ring-1 ring-white/10 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100">
      {children}
    </span>
  );
}

export function Sidebar({ collapsed = false, onToggleCollapsed }: SidebarProps) {
  const { data: user } = useSession();
  const logout = useLogout();

  return (
    <div className="flex h-full flex-col bg-slate-950 text-slate-300">
      <div
        className={cn(
          'flex h-16 shrink-0 items-center border-b border-white/5',
          collapsed ? 'justify-center px-2' : 'px-5',
        )}
      >
        <BrandMark compact={collapsed} inverted />
      </div>

      <nav aria-label="Main" className="flex-1 px-3 py-5">
        {!collapsed && (
          <p className="px-3 pb-2 text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
            Workspace
          </p>
        )}
        <ul className="space-y-1">
          {NAV_ITEMS.map(({ to, label, icon: Icon }) => (
            <li key={to}>
              <NavLink
                to={to}
                className={({ isActive }) =>
                  cn(
                    'group relative flex h-10 items-center gap-3 rounded-lg text-sm font-medium transition-colors',
                    collapsed ? 'justify-center' : 'px-3',
                    isActive
                      ? 'bg-gradient-to-r from-blue-600/25 to-violet-600/25 text-white ring-1 ring-white/10'
                      : 'text-slate-400 hover:bg-white/5 hover:text-white',
                  )
                }
              >
                {({ isActive }) => (
                  <>
                    {isActive && (
                      <span
                        aria-hidden
                        className="absolute inset-y-2 left-0 w-0.5 rounded-full bg-gradient-to-b from-blue-400 to-violet-400"
                      />
                    )}
                    <Icon
                      aria-hidden
                      className={cn('size-[18px] shrink-0', isActive && 'text-blue-300')}
                    />
                    <ItemLabel collapsed={collapsed}>{label}</ItemLabel>
                  </>
                )}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>

      <div className="space-y-1 border-t border-white/5 p-3">
        {onToggleCollapsed && (
          <button
            type="button"
            onClick={onToggleCollapsed}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className={cn(
              'group relative flex h-10 w-full items-center gap-3 rounded-lg text-sm text-slate-400 transition-colors hover:bg-white/5 hover:text-white',
              collapsed ? 'justify-center' : 'px-3',
            )}
          >
            {collapsed ? (
              <PanelLeftOpen aria-hidden className="size-[18px]" />
            ) : (
              <PanelLeftClose aria-hidden className="size-[18px]" />
            )}
            <ItemLabel collapsed={collapsed}>
              {collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            </ItemLabel>
          </button>
        )}

        {user && (
          <div
            className={cn(
              'flex items-center gap-3 rounded-lg py-2',
              collapsed ? 'flex-col px-0' : 'px-2',
            )}
          >
            <Avatar name={user.name} size="sm" />
            {!collapsed && (
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-white">{user.name}</p>
                <p className="truncate text-xs text-slate-500">{user.businessName}</p>
              </div>
            )}
            <button
              type="button"
              onClick={() => logout.mutate()}
              disabled={logout.isPending}
              aria-label="Log out"
              className="group relative flex size-8 shrink-0 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-white/5 hover:text-white disabled:opacity-50"
            >
              <LogOut aria-hidden className="size-4" />
              <span className="pointer-events-none absolute right-0 bottom-full mb-2 rounded-md bg-slate-900 px-2 py-1 text-xs font-medium whitespace-nowrap text-white opacity-0 shadow-lg ring-1 ring-white/10 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100">
                Log out
              </span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
