import { BellPlus, ChevronRight } from 'lucide-react';
import { useId, useState } from 'react';
import type { Reminder } from '../../api/types.ts';
import { ErrorState } from '../../components/feedback/ErrorState.tsx';
import { Button } from '../../components/ui/Button.tsx';
import { Skeleton } from '../../components/ui/Skeleton.tsx';
import { cn } from '../../lib/cn.ts';
import { stagger } from '../../lib/motion.ts';
import { useNow } from '../../lib/useNow.ts';
import type { PickedCustomer } from './pickedCustomer.ts';
import { DeleteReminderDialog } from './DeleteReminderDialog.tsx';
import { useReminderCounts, useReminders } from './hooks.ts';
import { ReminderFormDialog } from './ReminderFormDialog.tsx';
import { ReminderRow } from './ReminderRow.tsx';

type OpenDialog =
  | { type: 'create' }
  | { type: 'edit'; reminder: Reminder }
  | { type: 'delete'; reminder: Reminder }
  | null;

/**
 * A customer's follow-up reminders, on their profile: what's still to do (soonest first),
 * and the completed ones behind a toggle.
 */
export function CustomerReminders({
  customer,
  timeZone,
}: {
  customer: PickedCustomer;
  timeZone: string;
}) {
  const titleId = useId();
  const completedId = useId();
  const open = useReminders('open', customer.id);
  const counts = useReminderCounts(customer.id);
  const [showCompleted, setShowCompleted] = useState(false);
  const completed = useReminders('completed', customer.id, showCompleted);
  const now = useNow();
  const [dialog, setDialog] = useState<OpenDialog>(null);
  const close = () => setDialog(null);

  const openItems = open.data?.pages.flatMap((page) => page.data) ?? [];
  const completedItems = completed.data?.pages.flatMap((page) => page.data) ?? [];
  const completedCount = counts.data?.completed ?? 0;
  const overdue = counts.data?.overdue ?? 0;

  const list = (items: Reminder[]) => (
    <ul className="divide-y divide-line overflow-hidden rounded-lg border border-line bg-surface shadow-xs">
      {items.map((reminder, index) => (
        <ReminderRow
          key={reminder.id}
          reminder={reminder}
          timeZone={timeZone}
          now={now}
          compact
          onEdit={() => setDialog({ type: 'edit', reminder })}
          onDelete={() => setDialog({ type: 'delete', reminder })}
          style={stagger(index)}
          className="animate-rise-in"
        />
      ))}
    </ul>
  );

  return (
    <section aria-labelledby={titleId}>
      <div className="mb-2.5 flex items-center justify-between gap-2">
        <h2
          id={titleId}
          className="flex items-center gap-2 text-xs font-semibold tracking-wide text-fg-subtle uppercase"
        >
          Reminders
          {openItems.length > 0 && (
            <span
              className={cn(
                'rounded-full px-1.5 text-2xs font-medium tabular-nums',
                overdue > 0 ? 'bg-danger-soft text-danger' : 'bg-surface-muted text-fg-muted',
              )}
            >
              {counts.data?.open ?? openItems.length}
            </span>
          )}
        </h2>
        <Button size="xs" variant="ghost" onClick={() => setDialog({ type: 'create' })}>
          <BellPlus aria-hidden className="size-3.5" />
          Add reminder
        </Button>
      </div>

      {open.isPending ? (
        <Skeleton className="h-16 rounded-lg" />
      ) : open.isError ? (
        <ErrorState
          error={open.error}
          title="Couldn't load reminders"
          onRetry={() => void open.refetch()}
        />
      ) : openItems.length === 0 ? (
        <p className="rounded-lg border border-dashed border-line-strong px-4 py-4 text-center text-xs text-fg-muted">
          No follow-ups planned with {customer.name}.
        </p>
      ) : (
        <>
          {list(openItems)}
          {open.hasNextPage && (
            <Button
              size="sm"
              variant="ghost"
              className="mt-1.5 w-full"
              onClick={() => void open.fetchNextPage()}
              disabled={open.isFetchingNextPage}
            >
              {open.isFetchingNextPage ? 'Loading…' : 'Show more'}
            </Button>
          )}
        </>
      )}

      {completedCount > 0 && (
        <div className="mt-2">
          <button
            type="button"
            aria-expanded={showCompleted}
            aria-controls={completedId}
            onClick={() => setShowCompleted((s) => !s)}
            className="flex items-center gap-1 rounded-md px-1 py-0.5 text-xs font-medium text-fg-muted hover:text-fg"
          >
            <ChevronRight
              aria-hidden
              className={cn('size-3.5 transition-transform', showCompleted && 'rotate-90')}
            />
            Completed ({completedCount})
          </button>
          {showCompleted && (
            <div id={completedId} className="mt-1.5">
              {completed.isPending ? (
                <Skeleton className="h-12 rounded-lg" />
              ) : completed.isError ? (
                <ErrorState
                  error={completed.error}
                  title="Couldn't load completed reminders"
                  onRetry={() => void completed.refetch()}
                />
              ) : (
                list(completedItems)
              )}
            </div>
          )}
        </div>
      )}

      {dialog?.type === 'create' && (
        <ReminderFormDialog timeZone={timeZone} customer={customer} onClose={close} />
      )}
      {dialog?.type === 'edit' && (
        <ReminderFormDialog timeZone={timeZone} reminder={dialog.reminder} onClose={close} />
      )}
      {dialog?.type === 'delete' && (
        <DeleteReminderDialog reminder={dialog.reminder} timeZone={timeZone} onClose={close} />
      )}
    </section>
  );
}
