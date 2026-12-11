import {
  BellRing,
  LayoutGrid,
  type LucideIcon,
  Settings,
  SquareKanban,
  Trash2,
  Users,
} from 'lucide-react';

export interface NavItem {
  to: string;
  label: string;
  icon: LucideIcon;
}

/** The app's main sections, in sidebar order. Add an entry when a new section ships. */
export const NAV_ITEMS: readonly NavItem[] = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutGrid },
  { to: '/customers', label: 'Customers', icon: Users },
  { to: '/pipeline', label: 'Pipeline', icon: SquareKanban },
  { to: '/reminders', label: 'Reminders', icon: BellRing },
];

export const TRASH_ITEM: NavItem = { to: '/customers?view=trash', label: 'Trash', icon: Trash2 };

export const SETTINGS_ITEM: NavItem = { to: '/settings', label: 'Settings', icon: Settings };
