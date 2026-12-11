import { BellRing, CalendarCheck2, CheckCircle2, PartyPopper, Plus } from 'lucide-react';
import { type ReactNode, useState } from 'react';
import type { Reminder, ReminderCounts, ReminderView } from '../../api/types.ts';
import { ErrorState } from '../../components/feedback/ErrorState.tsx';
import { PageHeader } from '../../components/layout/Page.tsx';
import { Button } from '../../components/ui/Button.tsx';
import { EmptyState } from '../../components/ui/EmptyState.tsx';
import { SegmentedControl } from '../../components/ui/SegmentedControl.tsx';
import { Skeleton } from '../../components/ui/Skeleton.tsx';
import { cn } from '../../lib/cn.ts';
import { formatNumber } from '../../lib/format.ts';
import { stagger } from '../../lib/motion.ts';
import { useSearchParamsState } from '../../lib/useSearchParamsState.ts';
import { useNow } from '../../lib/useNow.ts';
import { useSession } from '../auth/hooks.ts';
import { DeleteReminderDialog } from './DeleteReminderDialog.tsx';
import { useReminderCounts, useReminders } from './hooks.ts';
import { ReminderFormDialog } from './ReminderFormDialog.tsx';
import { ReminderRow } from './ReminderRow.tsx';
import { type ReminderStatus, reminderStatus, STATUS_LABELS } from './reminderTime.ts';

const browserTimeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;

/** The tabs, in order. `open` groups everything still to do by when it's due. */
const VIEWS = [
  { value: 'open', label: 'All open', count: 'open' },
  { value: 'overdue', label: 'Overdue', count: 'overdue' },
  { value: 'today', label: 'Today', count: 'today' },
  { value: 'upcoming', label: 'Upcoming', count: 'upcoming' },
  { value: 'completed', label: 'Completed', count: 'completed' },
] as const satisfies readonly {
  value: ReminderView;
  label: string;
  count: keyof ReminderCounts;
}[];
type TabView = (typeof VIEWS)[number]['value'];
const isTabView = (v: string | null): v is TabView => VIEWS.some((view) => view.value === v);

type OpenDialog =
  | { type: 'create' }
  | { type: 'edit'; reminder: Reminder }
  | { type: 'delete'; reminder: Reminder }
  | null;

/** Every follow-up across customers: what's overdue, due today and coming up, and what's done. */
export function RemindersPage() {
  const timeZone = useSession().data?.timezone ?? browserTimeZone;
  const [searchParams, setSearchParams] = useSearchParamsState();
  const fromUrl = searchParams.get('view');
  const view: TabView = isTabView(fromUrl) ? fromUrl : 'open';
  const setView = (next: TabView) =>
    setSearchParams(
      (current) => {
        if (next === 'open') current.delete('view');
        else current.set('view', next);
        return current;
      },
      { replace: true },
    );

  const reminders = useReminders(view);
  const counts = useReminderCounts();
  const now = useNow();
  const [dialog, setDialog] = useState<OpenDialog>(null);
  const close = () => setDialog(null);
  const items = reminders.data?.pages.flatMap((page) => page.data) ?? [];
  const c = counts.data;

  const addButton = (
    <Button size="sm" variant="primary" onClick={() => setDialog({ type: 'create' })}>
      <Plus aria-hidden className="size-3.5" />
      Add reminder
    </Button>
  );

  return (
    <div className="flex min-h-[calc(100vh-3.25rem)] flex-col lg:min-h-screen">
      <PageHeader
        title="Reminders"
        icon={<BellRing aria-hidden />}
        description={c ? summarize(c) : undefined}
        actions={addButton}
      />

      <div className="scrollbar-thin overflow-x-auto border-b border-line px-4 py-2.5 sm:px-6">
        <SegmentedControl
          label="Show"
          value={view}
          onChange={setView}
          options={VIEWS.map((v) => ({
            value: v.value,
            label: v.label,
            count: c?.[v.count],
            tone: v.value === 'overdue' && c && c.overdue > 0 ? 'danger' : undefined,
          }))}
        />
      </div>

      <div className="flex flex-1 flex-col">
        {reminders.isPending ? (
          <ListSkeleton />
        ) : reminders.isError ? (
          <div className="p-4 sm:p-6">
            <ErrorState
              error={reminders.error}
              title="Couldn't load reminders"
              onRetry={() => void reminders.refetch()}
            />
          </div>
        ) : items.length === 0 ? (
          <Empty view={view} action={addButton} />
        ) : (
          <div
            className={cn('transition-opacity', reminders.isPlaceholderData && 'opacity-60')}
            aria-busy={reminders.isFetching}
          >
            <ReminderGroups
              items={items}
              grouped={view === 'open'}
              timeZone={timeZone}
              now={now}
              onEdit={(reminder) => setDialog({ type: 'edit', reminder })}
              onDelete={(reminder) => setDialog({ type: 'delete', reminder })}
            />
            {reminders.hasNextPage && (
              <div className="flex justify-center py-4">
                <Button
                  size="sm"
                  onClick={() => void reminders.fetchNextPage()}
                  disabled={reminders.isFetchingNextPage}
                >
                  {reminders.isFetchingNextPage ? 'Loading…' : 'Show more'}
                </Button>
              </div>
            )}
          </div>
        )}
      </div>

      {dialog?.type === 'create' && <ReminderFormDialog timeZone={timeZone} onClose={close} />}
      {dialog?.type === 'edit' && (
        <ReminderFormDialog timeZone={timeZone} reminder={dialog.reminder} onClose={close} />
      )}
      {dialog?.type === 'delete' && (
        <DeleteReminderDialog reminder={dialog.reminder} timeZone={timeZone} onClose={close} />
      )}
    </div>
  );
}

function summarize(c: ReminderCounts): string {
  const parts = [
    c.overdue && `${formatNumber(c.overdue)} overdue`,
    c.today && `${formatNumber(c.today)} due today`,
    c.upcoming && `${formatNumber(c.upcoming)} upcoming`,
  ].filter(Boolean);
  return parts.length ? parts.join(' · ') : 'Nothing to follow up on';
}

const GROUP_STYLES: Partial<Record<ReminderStatus, string>> = {
  overdue: 'text-danger',
  today: 'text-warning',
};

/**
 * The list. In "All open" the reminders (soonest first) are split under Overdue / Due today /
 * Upcoming headings; other tabs are a single list.
 */
function ReminderGroups({
  items,
  grouped,
  timeZone,
  now,
  onEdit,
  onDelete,
}: {
  items: Reminder[];
  grouped: boolean;
  timeZone: string;
  now: Date;
  onEdit: (reminder: Reminder) => void;
  onDelete: (reminder: Reminder) => void;
}) {
  const row = (reminder: Reminder, index: number) => (
    <ReminderRow
      key={reminder.id}
      reminder={reminder}
      timeZone={timeZone}
      now={now}
      showCustomer
      onEdit={() => onEdit(reminder)}
      onDelete={() => onDelete(reminder)}
      style={stagger(index, 16)}
      className="animate-row-in"
    />
  );

  if (!grouped)
    return <ul className="divide-y divide-line border-b border-line">{items.map(row)}</ul>;

  const groups: { status: ReminderStatus; items: Reminder[] }[] = [];
  for (const reminder of items) {
    const status = reminderStatus(reminder, now, timeZone);
    const last = groups.at(-1);
    if (last?.status === status) last.items.push(reminder);
    else groups.push({ status, items: [reminder] });
  }
  return (
    <>
      {groups.map((group) => (
        <section key={group.status} aria-label={STATUS_LABELS[group.status]}>
          <h2
            className={cn(
              'sticky top-0 z-[5] flex items-center gap-2 border-b border-line bg-surface-subtle/95 px-4 py-1.5 text-2xs font-semibold tracking-wide uppercase backdrop-blur sm:px-6 lg:top-13',
              GROUP_STYLES[group.status] ?? 'text-fg-subtle',
            )}
          >
            {STATUS_LABELS[group.status]}
            <span className="font-medium text-fg-subtle tabular-nums">{group.items.length}</span>
          </h2>
          <ul className="divide-y divide-line border-b border-line">{group.items.map(row)}</ul>
        </section>
      ))}
    </>
  );
}

function Empty({ view, action }: { view: TabView; action: ReactNode }) {
  switch (view) {
    case 'overdue':
      return (
        <EmptyState
          icon={PartyPopper}
          title="Nothing overdue"
          description="You're on top of every follow-up."
        />
      );
    case 'today':
      return (
        <EmptyState
          icon={CalendarCheck2}
          title="Nothing else due today"
          description="Reminders due later today will show here."
        />
      );
    case 'upcoming':
      return (
        <EmptyState
          icon={CalendarCheck2}
          title="Nothing coming up"
          description="Reminders due after today will show here."
          action={action}
        />
      );
    case 'completed':
      return (
        <EmptyState
          icon={CheckCircle2}
          title="No completed reminders yet"
          description="Tick a reminder off and it moves here."
        />
      );
    case 'open':
      return (
        <EmptyState
          icon={BellRing}
          title="No follow-ups to do"
          description="Add a reminder to follow up with a customer, and it will show here when it's due."
          action={action}
        />
      );
  }
}

function ListSkeleton() {
  return (
    <div role="status" aria-label="Loading reminders" className="divide-y divide-line">
      {Array.from({ length: 6 }, (_, i) => (
        <div key={i} className="flex h-12 items-center gap-3 px-4 sm:px-6">
          <Skeleton className="size-[18px] rounded-full" />
          <Skeleton className="h-3.5 w-56" />
          <Skeleton className="ml-auto hidden h-3.5 w-32 md:block" />
          <Skeleton className="hidden h-3.5 w-24 md:block" />
        </div>
      ))}
    </div>
  );
}
