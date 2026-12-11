import {
  ChevronsUpDown,
  LogOut,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  Settings,
} from 'lucide-react';
import type { ReactNode } from 'react';
import { Link, useLocation } from 'react-router';
import type { CustomerStatus } from '../../api/types.ts';
import { useLogout, useSession } from '../../features/auth/hooks.ts';
import { STATUS_DOT, STATUS_LABELS, STATUSES } from '../../features/customers/labels.ts';
import { useCustomerStats } from '../../features/dashboard/hooks.ts';
import { useReminderCounts } from '../../features/reminders/hooks.ts';
import { cn } from '../../lib/cn.ts';
import { formatNumber } from '../../lib/format.ts';
import { MOD_KEY } from '../../lib/platform.ts';
import { Avatar } from '../ui/Avatar.tsx';
import { Kbd } from '../ui/Kbd.tsx';
import { Menu, MenuHeader, MenuItem, MenuLink, MenuSeparator } from '../ui/Menu.tsx';
import { Tooltip } from '../ui/Tooltip.tsx';
import { NAV_ITEMS, type NavItem, SETTINGS_ITEM, TRASH_ITEM } from './navigation.ts';

interface SidebarProps {
  /** Icons only (desktop). The labels become hover/focus tooltips and stay the links' names. */
  collapsed?: boolean;
  /** Shows the collapse button (desktop only). */
  onToggleCollapsed?: () => void;
  /** Opens the command palette. */
  onOpenSearch: () => void;
  /** Leaves room at the top right for the mobile drawer's close button. */
  inDrawer?: boolean;
}

/**
 * The app's navigation: the workspace (account menu), search, the main sections, saved
 * pipeline views with live counts, and settings.
 */
export function Sidebar({
  collapsed = false,
  onToggleCollapsed,
  onOpenSearch,
  inDrawer,
}: SidebarProps) {
  const location = useLocation();
  const params = new URLSearchParams(location.search);
  const onCustomers = location.pathname.startsWith('/customers');
  const isTrash = onCustomers && params.get('view') === 'trash';
  const stageFilter = onCustomers && !isTrash ? params.get('status') : null;

  const reminders = useReminderCounts();
  const due = reminders.data ? reminders.data.overdue + reminders.data.today : 0;
  const badgeFor = (item: NavItem) =>
    item.to === '/reminders' && due > 0
      ? { count: due, urgent: (reminders.data?.overdue ?? 0) > 0, label: `${due} due` }
      : undefined;

  const isActive = (item: NavItem) => {
    if (item === TRASH_ITEM) return isTrash;
    // A stage view highlights its pipeline link; collapsed, those are hidden, so Customers.
    if (item.to === '/customers') return onCustomers && !isTrash && (!stageFilter || collapsed);
    return location.pathname.startsWith(item.to);
  };

  return (
    <div className="flex h-full flex-col bg-surface-subtle">
      <div
        className={cn(
          'flex h-13 shrink-0 items-center',
          collapsed ? 'justify-center px-2' : 'px-2.5',
          inDrawer && 'pr-12',
        )}
      >
        <WorkspaceMenu collapsed={collapsed} />
      </div>

      <div className={cn('pb-2', collapsed ? 'px-2' : 'px-2.5')}>
        <button
          type="button"
          onClick={onOpenSearch}
          aria-label="Search"
          aria-keyshortcuts="Control+K Meta+K"
          className={cn(
            'group relative flex h-8 w-full items-center gap-2 rounded-lg border border-line bg-surface text-sm text-fg-subtle shadow-xs transition-colors hover:border-line-strong hover:text-fg-muted',
            collapsed ? 'justify-center' : 'px-2.5',
          )}
        >
          <Search aria-hidden className="size-3.5 shrink-0" />
          {collapsed ? (
            <Tooltip>Search ({MOD_KEY} K)</Tooltip>
          ) : (
            <>
              <span className="flex-1 text-left">Search</span>
              {!inDrawer && (
                <span className="flex gap-0.5">
                  <Kbd>{MOD_KEY}</Kbd>
                  <Kbd>K</Kbd>
                </span>
              )}
            </>
          )}
        </button>
      </div>

      <nav
        aria-label="Main"
        className={cn(
          'flex min-h-0 flex-1 flex-col pt-2 pb-3',
          // Collapsed, the tooltips overflow to the right, so the nav mustn't clip them.
          collapsed ? 'px-2' : 'scrollbar-thin overflow-y-auto px-2.5',
        )}
      >
        <ul className="space-y-px">
          {NAV_ITEMS.map((item) => (
            <li key={item.to}>
              <SidebarLink
                item={item}
                active={isActive(item)}
                collapsed={collapsed}
                badge={badgeFor(item)}
              />
            </li>
          ))}
        </ul>

        {!collapsed && <PipelineViews activeStage={stageFilter} />}

        <ul className={cn('space-y-px', collapsed ? 'mt-1' : 'mt-5')}>
          {!collapsed && <SectionLabel>Records</SectionLabel>}
          <li>
            <SidebarLink item={TRASH_ITEM} active={isActive(TRASH_ITEM)} collapsed={collapsed} />
          </li>
        </ul>

        <ul className="mt-auto space-y-px pt-4">
          <li>
            <SidebarLink
              item={SETTINGS_ITEM}
              active={isActive(SETTINGS_ITEM)}
              collapsed={collapsed}
            />
          </li>
          {onToggleCollapsed && (
            <li>
              <button
                type="button"
                onClick={onToggleCollapsed}
                aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
                className={cn(itemClass(false), collapsed ? 'justify-center' : 'px-2')}
              >
                {collapsed ? (
                  <PanelLeftOpen aria-hidden className="size-4 shrink-0" />
                ) : (
                  <PanelLeftClose aria-hidden className="size-4 shrink-0" />
                )}
                <ItemLabel collapsed={collapsed}>
                  {collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
                </ItemLabel>
              </button>
            </li>
          )}
        </ul>
      </nav>
    </div>
  );
}

const itemClass = (active: boolean) =>
  cn(
    'group relative flex h-8 w-full items-center gap-2.5 rounded-md text-sm transition-colors',
    active
      ? 'bg-surface font-medium text-fg shadow-xs ring-1 ring-line'
      : 'text-fg-muted hover:bg-surface-muted hover:text-fg',
  );

/** A label that is visible when expanded, and a tooltip to the right when collapsed. */
function ItemLabel({ collapsed, children }: { collapsed: boolean; children: string }) {
  if (!collapsed) return <span className="truncate">{children}</span>;
  return (
    <>
      <span className="sr-only">{children}</span>
      <Tooltip>{children}</Tooltip>
    </>
  );
}

interface Badge {
  count: number;
  /** Something is overdue: shown in the danger colour. */
  urgent: boolean;
  /** Added to the link's name, e.g. "3 due". */
  label: string;
}

function SidebarLink({
  item: { to, label, icon: Icon },
  active,
  collapsed,
  badge,
}: {
  item: NavItem;
  active: boolean;
  collapsed: boolean;
  badge?: Badge | undefined;
}) {
  return (
    <Link
      to={to}
      aria-current={active ? 'page' : undefined}
      aria-label={badge ? `${label}, ${badge.label}` : undefined}
      className={cn(itemClass(active), collapsed ? 'justify-center' : 'px-2')}
    >
      <span className="relative shrink-0">
        <Icon aria-hidden className={cn('size-4', active ? 'text-fg' : 'text-fg-subtle')} />
        {badge && collapsed && (
          <span
            aria-hidden
            className={cn(
              'absolute -top-1 -right-1 size-2 rounded-full ring-2 ring-surface-subtle',
              badge.urgent ? 'bg-danger' : 'bg-warning',
            )}
          />
        )}
      </span>
      <ItemLabel collapsed={collapsed}>{label}</ItemLabel>
      {badge && !collapsed && (
        <span
          aria-hidden
          key={badge.count}
          className={cn(
            'animate-value-in ml-auto rounded-full px-1.5 text-2xs font-semibold tabular-nums',
            badge.urgent ? 'bg-danger-soft text-danger' : 'bg-warning-soft text-warning',
          )}
        >
          {badge.count}
        </span>
      )}
    </Link>
  );
}

function SectionLabel({ children }: { children: ReactNode }) {
  return (
    <li
      aria-hidden
      className="px-2 pb-1 text-2xs font-medium tracking-wide text-fg-subtle uppercase"
    >
      {children}
    </li>
  );
}

/** One link per pipeline stage, filtering the customer list, with how many are in it. */
function PipelineViews({ activeStage }: { activeStage: string | null }) {
  const stats = useCustomerStats('30d'); // stage counts are all-time; 30d shares the dashboard's cache
  // Undefined while loading; a stage with no customers may be missing from the stats (0).
  const countFor = (status: CustomerStatus) =>
    stats.data && (stats.data.byStatus.find((row) => row.status === status)?.count ?? 0);

  return (
    <ul className="mt-5 space-y-px">
      <SectionLabel>Pipeline</SectionLabel>
      {STATUSES.map((status) => {
        const active = activeStage === status;
        const count = countFor(status);
        return (
          <li key={status}>
            <Link
              to={`/customers?status=${status}`}
              aria-current={active ? 'page' : undefined}
              aria-label={
                count === undefined
                  ? STATUS_LABELS[status]
                  : `${STATUS_LABELS[status]}: ${formatNumber(count)} customer${count === 1 ? '' : 's'}`
              }
              className={cn(itemClass(active), 'px-2')}
            >
              <span className="flex size-4 shrink-0 items-center justify-center">
                <span aria-hidden className={cn('size-2 rounded-full', STATUS_DOT[status])} />
              </span>
              <span className="flex-1 truncate">{STATUS_LABELS[status]}</span>
              {count !== undefined && (
                <span key={count} className="animate-value-in text-xs text-fg-subtle tabular-nums">
                  {formatNumber(count)}
                </span>
              )}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

/** The business and signed-in user; opens the account menu (settings, log out). */
function WorkspaceMenu({ collapsed }: { collapsed: boolean }) {
  const { data: user } = useSession();
  const logout = useLogout();
  if (!user) return null;

  return (
    <Menu
      label="Account"
      placement={collapsed ? 'right-start' : 'bottom-start'}
      wrapperClassName={collapsed ? undefined : 'w-full'}
      className={collapsed ? undefined : 'w-full'}
      trigger={(props, open) => (
        <button
          {...props}
          type="button"
          aria-label="Account menu"
          className={cn(
            'group relative flex h-9 items-center gap-2 rounded-lg text-left transition-colors hover:bg-surface-muted',
            collapsed ? 'w-9 justify-center' : 'w-full px-1.5',
            open && 'bg-surface-muted',
          )}
        >
          <Avatar name={user.businessName} shape="square" size="sm" />
          {!collapsed && (
            <>
              <span className="min-w-0 flex-1 truncate text-sm font-semibold text-fg">
                {user.businessName}
              </span>
              <ChevronsUpDown aria-hidden className="size-3.5 shrink-0 text-fg-subtle" />
            </>
          )}
        </button>
      )}
    >
      <MenuHeader>
        <div className="flex items-center gap-2.5">
          <Avatar name={user.name} size="md" />
          <div className="min-w-0">
            <p className="truncate text-sm font-medium text-fg">{user.name}</p>
            <p className="truncate text-xs text-fg-subtle">{user.email}</p>
          </div>
        </div>
      </MenuHeader>
      <MenuSeparator />
      <MenuLink to={SETTINGS_ITEM.to}>
        <Settings aria-hidden />
        Settings
      </MenuLink>
      <MenuSeparator />
      <MenuItem onSelect={() => logout.mutate()} disabled={logout.isPending}>
        <LogOut aria-hidden />
        Log out
      </MenuItem>
    </Menu>
  );
}
