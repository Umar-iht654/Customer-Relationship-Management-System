import {
  type CollisionDetection,
  DndContext,
  type DragEndEvent,
  type DragStartEvent,
  DragOverlay,
  KeyboardSensor,
  pointerWithin,
  PointerSensor,
  rectIntersection,
  useSensor,
  useSensors,
} from '@dnd-kit/core';
import { useQueryClient } from '@tanstack/react-query';
import { Plus, Search, SquareKanban, Table2 } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { Link } from 'react-router';
import type { Customer } from '../../api/types.ts';
import { PageHeader } from '../../components/layout/Page.tsx';
import { Button } from '../../components/ui/Button.tsx';
import { Input, Select } from '../../components/ui/fields.tsx';
import { formatNumber } from '../../lib/format.ts';
import { useSearchParamsState } from '../../lib/useSearchParamsState.ts';
import { CustomerFormDialog } from '../customers/CustomerFormDialog.tsx';
import { isSource, SOURCE_LABELS, SOURCES, STATUSES } from '../customers/labels.ts';
import { type BoardFilters, type ColumnPage, pipelineKeys } from './api.ts';
import { columnTotal } from './boardCache.ts';
import {
  announcements,
  type CardData,
  columnCoordinates,
  dropTarget,
  screenReaderInstructions,
} from './dnd.ts';
import { useCollapsedColumns, useMoveCustomer } from './hooks.ts';
import { CardPreview } from './PipelineCard.tsx';
import { PipelineColumn } from './PipelineColumn.tsx';

const SEARCH_DELAY_MS = 300;

/** Pointer drops go where the pointer is; keyboard drops (no pointer) by overlap. */
const collision: CollisionDetection = (args) => {
  const hits = pointerWithin(args);
  return hits.length > 0 ? hits : rectIntersection(args);
};

/**
 * The sales pipeline as a Kanban board: one column per stage, a card per customer. Dragging
 * a card to another column changes their stage through the API (`PATCH /customers/:id`).
 * Search and the source filter narrow every column; both are kept in the URL.
 */
export function PipelinePage() {
  const [searchParams, setSearchParams] = useSearchParamsState();
  const source = searchParams.get('source');
  const filters = useMemo<BoardFilters>(
    () => ({ q: searchParams.get('q') ?? '', source: isSource(source) ? source : null }),
    [searchParams, source],
  );
  const setFilter = (name: 'q' | 'source', value: string) =>
    setSearchParams(
      (current) => {
        if (value) current.set(name, value);
        else current.delete(name);
        return current;
      },
      { replace: true },
    );

  const move = useMoveCustomer();
  const [collapsed, toggleCollapsed] = useCollapsedColumns();
  const [dragging, setDragging] = useState<Customer | null>(null);
  const [adding, setAdding] = useState(false);

  const sensors = useSensors(
    // A press (to open the profile or the menu) only becomes a drag after moving 6px.
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: columnCoordinates }),
  );

  const onDragStart = ({ active }: DragStartEvent) =>
    setDragging((active.data.current as CardData | undefined)?.customer ?? null);
  const onDragEnd = ({ active, over }: DragEndEvent) => {
    setDragging(null);
    const customer = (active.data.current as CardData | undefined)?.customer;
    const to = dropTarget(over?.id);
    if (customer && to) move(customer, to);
  };

  return (
    <div className="flex h-[calc(100dvh-3.25rem)] flex-col lg:h-dvh">
      <PageHeader
        title="Pipeline"
        icon={<SquareKanban aria-hidden />}
        description={<BoardTotal filters={filters} />}
        actions={
          <>
            <Link
              to="/customers"
              className="inline-flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-sm font-medium text-fg-muted transition-colors hover:bg-surface-muted hover:text-fg"
            >
              <Table2 aria-hidden className="size-3.5" />
              Table view
            </Link>
            <Button size="sm" variant="primary" onClick={() => setAdding(true)}>
              <Plus aria-hidden className="size-3.5" />
              Add customer
            </Button>
          </>
        }
      />

      <div className="flex flex-col gap-2 border-b border-line px-4 py-2.5 sm:flex-row sm:items-center sm:px-6">
        <SearchBox value={filters.q} onSearch={(q) => setFilter('q', q)} />
        <Select
          compact
          aria-label="Source"
          value={filters.source ?? ''}
          onChange={(e) => setFilter('source', isSource(e.target.value) ? e.target.value : '')}
          className="sm:w-40"
        >
          <option value="">All sources</option>
          {SOURCES.map((s) => (
            <option key={s} value={s}>
              {SOURCE_LABELS[s]}
            </option>
          ))}
        </Select>
        <p className="hidden text-xs text-fg-subtle lg:ml-auto lg:block">
          Drag a card to another stage, or use its ⋯ menu.
        </p>
      </div>

      <DndContext
        sensors={sensors}
        collisionDetection={collision}
        accessibility={{ announcements, screenReaderInstructions }}
        onDragStart={onDragStart}
        onDragEnd={onDragEnd}
        onDragCancel={() => setDragging(null)}
      >
        <div
          aria-label="Pipeline stages"
          role="region"
          // `relative`: visually hidden (absolute) text inside stays within this scroll area,
          // rather than widening the page.
          className="scrollbar-thin relative flex min-h-0 flex-1 snap-x snap-mandatory gap-3 overflow-x-auto p-4 sm:px-6 lg:snap-none"
        >
          {STATUSES.map((status) => (
            <PipelineColumn
              key={status}
              status={status}
              filters={filters}
              collapsed={collapsed.includes(status)}
              onToggleCollapsed={() => toggleCollapsed(status)}
              onMove={move}
              isSource={dragging?.status === status}
            />
          ))}
        </div>
        <DragOverlay dropAnimation={{ duration: 180, easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)' }}>
          {dragging && <CardPreview customer={dragging} />}
        </DragOverlay>
      </DndContext>

      {adding && <CustomerFormDialog onClose={() => setAdding(false)} />}
    </div>
  );
}

/** "42 customers" (or "3 matching"), summed from the columns' cached totals. */
function BoardTotal({ filters }: { filters: BoardFilters }) {
  const queryClient = useQueryClient();
  // Read from the query cache with useSyncExternalStore: it's built for subscribing to an
  // outside store, including updates that happen while other components render.
  const sum = useSyncExternalStore(
    useCallback((onChange) => queryClient.getQueryCache().subscribe(onChange), [queryClient]),
    () => {
      let total = 0;
      for (const status of STATUSES) {
        const column = columnTotal(
          queryClient.getQueryData<{ pages: ColumnPage[]; pageParams: unknown[] }>(
            pipelineKeys.column(filters, status),
          ),
        );
        if (column === undefined) return -1; // not all loaded yet
        total += column;
      }
      return total;
    },
  );
  if (sum < 0) return <>Loading…</>;
  const filtered = !!(filters.q.trim() || filters.source);
  return (
    <>
      {formatNumber(sum)} {filtered ? 'matching' : sum === 1 ? 'customer' : 'customers'}
    </>
  );
}

/** Search box that narrows the board once typing pauses. */
function SearchBox({ value, onSearch }: { value: string; onSearch: (q: string) => void }) {
  const [text, setText] = useState(value);
  const [lastValue, setLastValue] = useState(value);
  if (value !== lastValue) {
    setLastValue(value);
    setText(value);
  }
  const onSearchRef = useRef(onSearch);
  useEffect(() => {
    onSearchRef.current = onSearch;
  });
  useEffect(() => {
    if (text === value) return;
    const timer = setTimeout(() => onSearchRef.current(text), SEARCH_DELAY_MS);
    return () => clearTimeout(timer);
  }, [text, value]);

  return (
    <Input
      type="search"
      compact
      aria-label="Search the pipeline"
      placeholder="Search name, company, email or phone…"
      value={text}
      onChange={(e) => setText(e.target.value)}
      icon={<Search aria-hidden className="size-3.5" />}
      className="w-full sm:max-w-sm"
    />
  );
}
