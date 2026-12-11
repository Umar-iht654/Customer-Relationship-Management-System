import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { BellPlus, CornerDownLeft, type LucideIcon, Plus, Search } from 'lucide-react';
import {
  type KeyboardEvent,
  type ReactNode,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router';
import { customerKeys, fetchCustomers } from '../../features/customers/api.ts';
import { STATUS_DOT, STATUS_LABELS, STATUSES } from '../../features/customers/labels.ts';
import { cn } from '../../lib/cn.ts';
import { Avatar } from '../ui/Avatar.tsx';
import { Kbd } from '../ui/Kbd.tsx';
import { useModal } from '../ui/useModal.ts';
import { NAV_ITEMS, SETTINGS_ITEM, TRASH_ITEM } from './navigation.ts';

const SEARCH_DELAY_MS = 200;
const MAX_RESULTS = 6;

interface Command {
  id: string;
  group: 'Customers' | 'Actions' | 'Go to' | 'Pipeline';
  label: string;
  /** Extra words that match a search. */
  keywords?: string;
  hint?: string;
  icon?: LucideIcon;
  /** Custom leading visual (an avatar, a stage dot). */
  leading?: ReactNode;
  run: () => void;
}

interface CommandPaletteProps {
  onClose: () => void;
  onCreateCustomer: () => void;
  onCreateReminder: () => void;
}

/**
 * Quick navigation and search (⌘K / Ctrl+K): jump to any page or pipeline stage, start
 * adding a customer, or find a customer by name, company, email or phone.
 * A combobox with a listbox of results, driven by the arrow keys and Enter.
 */
export function CommandPalette({
  onClose,
  onCreateCustomer,
  onCreateReminder,
}: CommandPaletteProps) {
  const navigate = useNavigate();
  const panel = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const listId = useId();
  const optionId = (index: number) => `${listId}-option-${index}`;
  const [text, setText] = useState('');
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  useModal(panel, onClose, input);

  // Search the API once typing pauses.
  useEffect(() => {
    const timer = setTimeout(() => setQuery(text.trim()), SEARCH_DELAY_MS);
    return () => clearTimeout(timer);
  }, [text]);

  const params = { q: query, pageSize: MAX_RESULTS, sort: 'updatedAt', order: 'desc' } as const;
  const customers = useQuery({
    queryKey: customerKeys.list(params),
    queryFn: ({ signal }) => fetchCustomers(params, signal),
    enabled: query.length > 0,
    placeholderData: keepPreviousData,
  });

  const go = (to: string) => () => {
    onClose();
    void navigate(to);
  };

  const commands = useMemo<Command[]>(() => {
    const needle = text.trim().toLowerCase();
    const matches = (c: Command) =>
      !needle || `${c.label} ${c.keywords ?? ''}`.toLowerCase().includes(needle);

    const staticCommands: Command[] = [
      {
        id: 'create-customer',
        group: 'Actions',
        label: 'Add customer',
        keywords: 'new create contact lead',
        icon: Plus,
        run: () => {
          onClose();
          onCreateCustomer();
        },
      },
      {
        id: 'create-reminder',
        group: 'Actions',
        label: 'Add reminder',
        keywords: 'follow up follow-up task todo due remind',
        icon: BellPlus,
        run: () => {
          onClose();
          onCreateReminder();
        },
      },
      ...[...NAV_ITEMS, TRASH_ITEM, SETTINGS_ITEM].map<Command>((item) => ({
        id: `nav-${item.to}`,
        group: 'Go to',
        label: item.label,
        keywords: item === TRASH_ITEM ? 'deleted restore' : undefined,
        icon: item.icon,
        run: go(item.to),
      })),
      ...STATUSES.map<Command>((status) => ({
        id: `stage-${status}`,
        group: 'Pipeline',
        label: STATUS_LABELS[status],
        keywords: 'stage pipeline status',
        hint: 'Stage',
        leading: <span className={cn('size-2 rounded-full', STATUS_DOT[status])} />,
        run: go(`/customers?status=${status}`),
      })),
    ];

    const found: Command[] =
      needle && customers.data
        ? customers.data.data.map((customer) => {
            const name = `${customer.firstName} ${customer.lastName}`;
            return {
              id: `customer-${customer.id}`,
              group: 'Customers',
              label: name,
              hint: customer.company ?? customer.email ?? undefined,
              leading: <Avatar name={name} size="xs" />,
              run: go(`/customers/${customer.id}`),
            };
          })
        : [];

    return [...found, ...staticCommands.filter(matches)];
    // `go` and the callbacks only close over stable values (navigate, props).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [text, customers.data]);

  // Keep the highlighted option in range as results change.
  const activeIndex = Math.min(active, Math.max(commands.length - 1, 0));

  useEffect(() => {
    document.getElementById(optionId(activeIndex))?.scrollIntoView?.({ block: 'nearest' });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeIndex]);

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setActive((activeIndex + 1) % Math.max(commands.length, 1));
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setActive((activeIndex - 1 + commands.length) % Math.max(commands.length, 1));
    } else if (event.key === 'Enter') {
      event.preventDefault();
      commands[activeIndex]?.run();
    }
  };

  const searching = text.trim().length > 0 && (customers.isFetching || query !== text.trim());

  let lastGroup: string | undefined;
  return createPortal(
    <div className="fixed inset-0 z-50 flex items-start justify-center p-3 pt-[12vh] sm:p-6 sm:pt-[14vh]">
      <div aria-hidden onClick={onClose} className="animate-fade-in absolute inset-0 bg-fg/25" />
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-label="Search and commands"
        className="animate-pop-in relative flex max-h-[min(32rem,76vh)] w-full max-w-xl flex-col overflow-hidden rounded-xl bg-surface shadow-popover"
      >
        <div className="flex items-center gap-2.5 border-b border-line px-4">
          <Search aria-hidden className="size-4 shrink-0 text-fg-subtle" />
          <input
            ref={input}
            role="combobox"
            aria-expanded="true"
            aria-controls={listId}
            aria-activedescendant={commands.length ? optionId(activeIndex) : undefined}
            aria-autocomplete="list"
            aria-label="Search customers, pages and commands"
            placeholder="Search customers, or jump to…"
            value={text}
            onChange={(e) => {
              setText(e.target.value);
              setActive(0);
            }}
            onKeyDown={onKeyDown}
            className="h-12 min-w-0 flex-1 bg-transparent text-base text-fg outline-none placeholder:text-fg-subtle"
          />
          {searching && (
            <span
              aria-hidden
              className="size-3.5 shrink-0 animate-spin rounded-full border-2 border-line border-t-accent"
            />
          )}
          <Kbd className="hidden sm:inline-flex">Esc</Kbd>
        </div>

        <ul
          id={listId}
          role="listbox"
          aria-label="Results"
          className="scrollbar-thin flex-1 overflow-y-auto p-1.5"
        >
          {commands.length === 0 && (
            <li role="presentation" className="px-3 py-10 text-center text-sm text-fg-muted">
              {searching ? 'Searching…' : `No results for “${text.trim()}”`}
            </li>
          )}
          {commands.map((command, index) => {
            const header = command.group !== lastGroup ? command.group : null;
            lastGroup = command.group;
            const Icon = command.icon;
            const selected = index === activeIndex;
            return (
              <li key={command.id} role="presentation">
                {header && (
                  <div
                    // Decorative here: each option's group is in its accessible description.
                    aria-hidden
                    className="px-2.5 pt-2.5 pb-1 text-2xs font-medium tracking-wide text-fg-subtle uppercase"
                  >
                    {header}
                  </div>
                )}
                <div
                  id={optionId(index)}
                  role="option"
                  aria-selected={selected}
                  aria-description={command.group}
                  onMouseMove={() => !selected && setActive(index)}
                  onClick={command.run}
                  className={cn(
                    'flex h-9 cursor-pointer items-center gap-2.5 rounded-md px-2.5 text-sm',
                    selected ? 'bg-surface-muted text-fg' : 'text-fg-muted',
                  )}
                >
                  <span className="flex size-5 shrink-0 items-center justify-center text-fg-subtle">
                    {command.leading ?? (Icon && <Icon aria-hidden className="size-4" />)}
                  </span>
                  <span className="truncate font-medium text-fg">{command.label}</span>
                  {command.hint && (
                    <span className="truncate text-xs text-fg-subtle">{command.hint}</span>
                  )}
                  {selected && (
                    <CornerDownLeft
                      aria-hidden
                      className="ml-auto size-3.5 shrink-0 text-fg-subtle"
                    />
                  )}
                </div>
              </li>
            );
          })}
        </ul>

        <div className="flex items-center gap-4 border-t border-line bg-surface-subtle px-4 py-2 text-xs text-fg-subtle">
          <span className="flex items-center gap-1">
            <Kbd>↑</Kbd>
            <Kbd>↓</Kbd> to navigate
          </span>
          <span className="flex items-center gap-1">
            <Kbd>↵</Kbd> to open
          </span>
        </div>
      </div>
    </div>,
    document.body,
  );
}
