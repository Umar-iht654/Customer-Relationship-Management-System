import { AlertCircle, Check, Pencil, Trash2 } from 'lucide-react';
import type { CSSProperties } from 'react';
import type { Reminder } from '../../api/types.ts';
import { Avatar } from '../../components/ui/Avatar.tsx';
import { IconButton } from '../../components/ui/Button.tsx';
import { cn } from '../../lib/cn.ts';
import { formatDateTime } from '../../lib/format.ts';
import { CustomerLink } from '../customers/CustomerLink.tsx';
import { useToggleReminder } from './hooks.ts';
import { formatDue, type ReminderStatus, reminderStatus } from './reminderTime.ts';

const DUE_STYLES: Record<ReminderStatus, string> = {
  overdue: 'text-danger font-medium',
  today: 'text-warning font-medium',
  upcoming: 'text-fg-muted',
  completed: 'text-fg-faint',
};

interface ReminderRowProps {
  reminder: Reminder;
  timeZone: string;
  now: Date;
  /** Show who it's for (lists across customers); hidden on the customer's own profile. */
  showCustomer?: boolean;
  /** Tighter padding for the profile's side panel. */
  compact?: boolean;
  onEdit: () => void;
  onDelete: () => void;
  style?: CSSProperties;
  className?: string;
}

/** One reminder: a checkbox to complete it, what to do, for whom, when, and actions. */
export function ReminderRow({
  reminder,
  timeZone,
  now,
  showCustomer = false,
  compact = false,
  onEdit,
  onDelete,
  style,
  className,
}: ReminderRowProps) {
  const toggle = useToggleReminder();
  const status = reminderStatus(reminder, now, timeZone);
  // Show the change straight away; the list catches up when it refetches.
  const completed = toggle.isPending ? !!toggle.variables?.completed : reminder.completed;
  const name = `${reminder.customer.firstName} ${reminder.customer.lastName}`;
  const due = formatDue(reminder.dueDate, timeZone, now);
  const exactDue = formatDateTime(reminder.dueDate, timeZone);

  return (
    <li
      style={style}
      className={cn(
        'group/row flex items-center gap-3 transition-colors hover:bg-surface-subtle',
        compact ? 'px-3 py-2.5' : 'min-h-12 px-4 py-2 sm:px-6',
        className,
      )}
    >
      <button
        type="button"
        role="checkbox"
        aria-checked={completed}
        aria-label={`${completed ? 'Reopen' : 'Complete'}: ${reminder.title}`}
        // aria-disabled, not disabled: a disabled button loses keyboard focus mid-save.
        aria-disabled={toggle.isPending}
        onClick={() => {
          if (!toggle.isPending) toggle.mutate({ reminder, completed: !reminder.completed });
        }}
        className={cn(
          'flex size-[18px] shrink-0 items-center justify-center rounded-full border-[1.5px] transition-[background-color,border-color,transform] duration-200 active:scale-90',
          completed
            ? 'border-success bg-success text-white'
            : status === 'overdue'
              ? 'border-danger/60 text-transparent hover:border-success hover:bg-success-soft hover:text-success'
              : 'border-fg-faint text-transparent hover:border-success hover:bg-success-soft hover:text-success',
        )}
      >
        <Check aria-hidden strokeWidth={3} className="size-2.5" />
      </button>

      <div className="min-w-0 flex-1">
        <p
          className={cn(
            'truncate text-sm transition-colors',
            completed ? 'text-fg-subtle line-through decoration-fg-faint' : 'text-fg',
          )}
        >
          {reminder.title}
        </p>
        {/* Narrow screens (and the side panel): who and when, under the title. */}
        <p className={cn('mt-0.5 truncate text-xs', !compact && 'md:hidden')}>
          {showCustomer && <span className="text-fg-muted">{name} · </span>}
          <time dateTime={reminder.dueDate} title={exactDue} className={DUE_STYLES[status]}>
            {due}
          </time>
        </p>
      </div>

      {showCustomer && !compact && (
        <span className="hidden w-52 min-w-0 items-center gap-2 text-sm md:flex">
          <Avatar name={name} size="xs" />
          <CustomerLink id={reminder.customer.id} className="truncate text-fg-muted">
            {name}
          </CustomerLink>
        </span>
      )}
      {!compact && (
        <time
          dateTime={reminder.dueDate}
          title={exactDue}
          className={cn(
            'hidden w-44 shrink-0 items-center justify-end gap-1 text-right text-sm tabular-nums md:flex',
            DUE_STYLES[status],
          )}
        >
          {status === 'overdue' && <AlertCircle aria-hidden className="size-3.5 shrink-0" />}
          {due}
        </time>
      )}

      <div className="-mr-1.5 flex shrink-0 gap-0.5 transition-opacity [@media(hover:hover)]:opacity-0 [@media(hover:hover)]:group-focus-within/row:opacity-100 [@media(hover:hover)]:group-hover/row:opacity-100">
        <IconButton size="sm" label={`Edit reminder: ${reminder.title}`} onClick={onEdit}>
          <Pencil aria-hidden className="size-3.5" />
        </IconButton>
        <IconButton
          size="sm"
          tone="danger"
          label={`Delete reminder: ${reminder.title}`}
          onClick={onDelete}
        >
          <Trash2 aria-hidden className="size-3.5" />
        </IconButton>
      </div>
    </li>
  );
}
