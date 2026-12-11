import { MessagesSquare, Pencil, Plus, SearchX, Trash2 } from 'lucide-react';
import { useId, useState } from 'react';
import type { ContactHistoryEntry, ContactType } from '../../api/types.ts';
import { ErrorState } from '../../components/feedback/ErrorState.tsx';
import { Button } from '../../components/ui/Button.tsx';
import { Card, CardHeader } from '../../components/ui/Card.tsx';
import { EmptyState } from '../../components/ui/EmptyState.tsx';
import { FormField, Input, Select } from '../../components/ui/fields.tsx';
import { Skeleton } from '../../components/ui/Skeleton.tsx';
import { cn } from '../../lib/cn.ts';
import { formatDateTime } from '../../lib/format.ts';
import { addDays, toZonedDate } from '../../lib/timezone.ts';
import { DeleteInteractionDialog } from './DeleteInteractionDialog.tsx';
import { useTimeline } from './hooks.ts';
import { InteractionFormDialog } from './InteractionFormDialog.tsx';
import { CONTACT_TYPE_KEYS, CONTACT_TYPES, contactTypeNoun } from './labels.ts';
import { type TimelineFilterState, useTimelineFilters } from './useTimelineFilters.ts';

interface ContactTimelineProps {
  customerId: string;
  customerName: string;
  timeZone: string;
}

type OpenDialog =
  | { type: 'record' }
  | { type: 'edit'; entry: ContactHistoryEntry }
  | { type: 'delete'; entry: ContactHistoryEntry }
  | null;

/** A customer's interactions, newest first, grouped by day, with filters and actions. */
export function ContactTimeline({ customerId, customerName, timeZone }: ContactTimelineProps) {
  const titleId = useId();
  const { filters, apiFilters, isFiltered, rangeError, update, clear } =
    useTimelineFilters(timeZone);
  const timeline = useTimeline(customerId, apiFilters, !rangeError);
  const [dialog, setDialog] = useState<OpenDialog>(null);
  const close = () => setDialog(null);

  const entries = timeline.data?.pages.flatMap((page) => page.data) ?? [];
  const recordButton = (
    <Button size="sm" variant="primary" onClick={() => setDialog({ type: 'record' })}>
      <Plus aria-hidden className="size-4" />
      Record interaction
    </Button>
  );

  return (
    <Card aria-labelledby={titleId}>
      <CardHeader
        titleId={titleId}
        title="Contact history"
        description={`Calls, emails, meetings and messages, ${filters.order === 'asc' ? 'oldest' : 'newest'} first`}
        action={recordButton}
      />
      <TimelineFilterBar
        filters={filters}
        rangeError={rangeError}
        isFiltered={isFiltered}
        onChange={update}
        onClear={clear}
      />

      <div className="px-5 pb-5">
        {rangeError ? null : timeline.isPending ? (
          <div className="space-y-4 pt-2" aria-hidden>
            {Array.from({ length: 3 }, (_, i) => (
              <Skeleton key={i} className="h-16" />
            ))}
          </div>
        ) : timeline.isError ? (
          <ErrorState
            error={timeline.error}
            title="Couldn't load the contact history"
            onRetry={() => void timeline.refetch()}
          />
        ) : entries.length === 0 ? (
          isFiltered ? (
            <EmptyState
              icon={SearchX}
              title="No interactions match these filters"
              description="Try other types or dates, or clear the filters."
              action={<Button onClick={clear}>Clear filters</Button>}
            />
          ) : (
            <EmptyState
              icon={MessagesSquare}
              title="No interactions yet"
              description={`Record calls, emails, meetings and messages with ${customerName} to build their history.`}
            />
          )
        ) : (
          <div
            className={cn(
              'transition-opacity',
              timeline.isFetching && !timeline.isFetchingNextPage && 'opacity-60',
            )}
            aria-busy={timeline.isFetching}
          >
            <DayGroups
              entries={entries}
              timeZone={timeZone}
              onEdit={(entry) => setDialog({ type: 'edit', entry })}
              onDelete={(entry) => setDialog({ type: 'delete', entry })}
            />
            {timeline.hasNextPage && (
              <div className="mt-4 flex justify-center">
                <Button
                  size="sm"
                  onClick={() => void timeline.fetchNextPage()}
                  disabled={timeline.isFetchingNextPage}
                >
                  {timeline.isFetchingNextPage
                    ? 'Loading…'
                    : filters.order === 'asc'
                      ? 'Load newer interactions'
                      : 'Load older interactions'}
                </Button>
              </div>
            )}
          </div>
        )}
      </div>

      {dialog?.type === 'record' && (
        <InteractionFormDialog
          customerId={customerId}
          customerName={customerName}
          timeZone={timeZone}
          onClose={close}
        />
      )}
      {dialog?.type === 'edit' && (
        <InteractionFormDialog
          customerId={customerId}
          customerName={customerName}
          timeZone={timeZone}
          entry={dialog.entry}
          onClose={close}
        />
      )}
      {dialog?.type === 'delete' && (
        <DeleteInteractionDialog entry={dialog.entry} timeZone={timeZone} onClose={close} />
      )}
    </Card>
  );
}

function TimelineFilterBar({
  filters,
  rangeError,
  isFiltered,
  onChange,
  onClear,
}: {
  filters: TimelineFilterState;
  rangeError?: string;
  isFiltered: boolean;
  onChange: (changes: Partial<TimelineFilterState>) => void;
  onClear: () => void;
}) {
  const toggle = (type: ContactType) =>
    onChange({
      types: filters.types.includes(type)
        ? filters.types.filter((t) => t !== type)
        : [...filters.types, type],
    });
  const chip = (pressed: boolean) =>
    cn(
      'flex items-center gap-1.5 rounded-full border px-3 py-1 text-sm font-medium transition-colors',
      pressed
        ? 'border-blue-500 bg-blue-50 text-blue-700'
        : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50',
    );

  return (
    <div className="space-y-4 border-b border-slate-200/80 px-5 pt-4 pb-5">
      <div role="group" aria-label="Interaction types" className="flex flex-wrap gap-2">
        <button
          type="button"
          aria-pressed={filters.types.length === 0}
          onClick={() => onChange({ types: [] })}
          className={chip(filters.types.length === 0)}
        >
          All types
        </button>
        {CONTACT_TYPE_KEYS.map((type) => {
          const { label, icon: Icon } = CONTACT_TYPES[type];
          const pressed = filters.types.includes(type);
          return (
            <button
              key={type}
              type="button"
              aria-pressed={pressed}
              onClick={() => toggle(type)}
              className={chip(pressed)}
            >
              <Icon aria-hidden className="size-3.5" />
              {label}
            </button>
          );
        })}
      </div>

      <div className="grid gap-3 sm:grid-cols-[1fr_1fr_1fr_auto] sm:items-start">
        <FormField label="From" error={rangeError} markOptional={false}>
          {(props) => (
            <Input
              {...props}
              type="date"
              value={filters.from}
              max={filters.to || undefined}
              onChange={(e) => onChange({ from: e.target.value })}
            />
          )}
        </FormField>
        <FormField label="To" markOptional={false}>
          {(props) => (
            <Input
              {...props}
              type="date"
              value={filters.to}
              min={filters.from || undefined}
              onChange={(e) => onChange({ to: e.target.value })}
            />
          )}
        </FormField>
        <FormField label="Order" markOptional={false}>
          {(props) => (
            <Select
              {...props}
              value={filters.order}
              onChange={(e) => onChange({ order: e.target.value === 'asc' ? 'asc' : 'desc' })}
            >
              <option value="desc">Newest first</option>
              <option value="asc">Oldest first</option>
            </Select>
          )}
        </FormField>
        {isFiltered && (
          <Button variant="ghost" onClick={onClear} className="sm:mt-7">
            Clear filters
          </Button>
        )}
      </div>
    </div>
  );
}

function DayGroups({
  entries,
  timeZone,
  onEdit,
  onDelete,
}: {
  entries: ContactHistoryEntry[];
  timeZone: string;
  onEdit: (entry: ContactHistoryEntry) => void;
  onDelete: (entry: ContactHistoryEntry) => void;
}) {
  const today = toZonedDate(new Date(), timeZone);
  const groups: { day: string; entries: ContactHistoryEntry[] }[] = [];
  for (const entry of entries) {
    const day = toZonedDate(entry.contactDate, timeZone);
    const last = groups.at(-1);
    if (last?.day === day) last.entries.push(entry);
    else groups.push({ day, entries: [entry] });
  }

  return (
    <div className="space-y-6 pt-5">
      {groups.map((group) => (
        <section key={group.day} aria-label={dayLabel(group.day, today)}>
          <h3 className="mb-3 text-xs font-semibold tracking-wide text-slate-500 uppercase">
            {dayLabel(group.day, today)}
          </h3>
          <ol className="space-y-0">
            {group.entries.map((entry, index) => (
              <TimelineEntry
                key={entry.id}
                entry={entry}
                timeZone={timeZone}
                isLast={index === group.entries.length - 1}
                onEdit={() => onEdit(entry)}
                onDelete={() => onDelete(entry)}
              />
            ))}
          </ol>
        </section>
      ))}
    </div>
  );
}

const dayFormat = new Intl.DateTimeFormat(undefined, {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  timeZone: 'UTC',
});

function dayLabel(day: string, today: string): string {
  if (day === today) return 'Today';
  if (day === addDays(today, -1)) return 'Yesterday';
  return dayFormat.format(new Date(`${day}T00:00:00Z`));
}

const timeFormat = (timeZone: string) =>
  new Intl.DateTimeFormat(undefined, { timeStyle: 'short', timeZone });

function TimelineEntry({
  entry,
  timeZone,
  isLast,
  onEdit,
  onDelete,
}: {
  entry: ContactHistoryEntry;
  timeZone: string;
  isLast: boolean;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const { icon: Icon } = CONTACT_TYPES[entry.type];
  const noun = contactTypeNoun(entry.type);
  const when = formatDateTime(entry.contactDate, timeZone);

  return (
    <li className="relative flex gap-3 pb-5 last:pb-0">
      {!isLast && <span aria-hidden className="absolute top-9 bottom-0 left-4 w-px bg-slate-200" />}
      <span className="relative flex size-8 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-blue-50 to-violet-50 text-blue-600 ring-1 ring-blue-100">
        <Icon aria-hidden className="size-4" />
      </span>
      <div className="group min-w-0 flex-1 rounded-xl border border-slate-200/80 bg-white px-4 py-3">
        <div className="flex items-start justify-between gap-3">
          <p className="text-sm">
            <span className="font-medium text-slate-900">{noun}</span>
            <time dateTime={entry.contactDate} title={when} className="ml-2 text-slate-500">
              {timeFormat(timeZone).format(new Date(entry.contactDate))}
            </time>
          </p>
          <div className="-mt-1 -mr-2 flex shrink-0 gap-0.5">
            <button
              type="button"
              onClick={onEdit}
              aria-label={`Edit ${noun.toLowerCase()} on ${when}`}
              title="Edit"
              className="flex size-7 items-center justify-center rounded-md text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            >
              <Pencil aria-hidden className="size-3.5" />
            </button>
            <button
              type="button"
              onClick={onDelete}
              aria-label={`Delete ${noun.toLowerCase()} on ${when}`}
              title="Delete"
              className="flex size-7 items-center justify-center rounded-md text-slate-400 hover:bg-red-50 hover:text-red-600"
            >
              <Trash2 aria-hidden className="size-3.5" />
            </button>
          </div>
        </div>
        <p className="mt-1 text-sm whitespace-pre-line text-slate-700">{entry.summary}</p>
        {entry.outcome && (
          <p className="mt-2 text-sm text-slate-500">
            <span className="font-medium text-slate-600">Outcome:</span> {entry.outcome}
          </p>
        )}
      </div>
    </li>
  );
}
