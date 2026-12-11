import { useDraggable } from '@dnd-kit/core';
import { Ellipsis, ExternalLink, GripVertical } from 'lucide-react';
import type { CSSProperties } from 'react';
import type { Customer, CustomerStatus } from '../../api/types.ts';
import { Avatar } from '../../components/ui/Avatar.tsx';
import { Menu, MenuItem, MenuLink, MenuSeparator } from '../../components/ui/Menu.tsx';
import { cn } from '../../lib/cn.ts';
import { formatRelativeTime } from '../../lib/format.ts';
import { CustomerLink } from '../customers/CustomerLink.tsx';
import { SOURCE_LABELS, STATUS_DOT, STATUS_LABELS, STATUSES } from '../customers/labels.ts';
import type { CardData } from './dnd.ts';

interface PipelineCardProps {
  customer: Customer;
  onMove: (customer: Customer, to: CustomerStatus) => void;
  style?: CSSProperties;
}

/**
 * A customer on the board. Drag it (anywhere with a mouse or finger, or with the handle from
 * the keyboard) onto another stage, or use its menu's "Move to" (no dragging needed).
 */
export function PipelineCard({ customer, onMove, style }: PipelineCardProps) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, isDragging } = useDraggable({
    id: customer.id,
    data: { customer } satisfies CardData,
  });
  const name = `${customer.firstName} ${customer.lastName}`;

  return (
    <article
      ref={setNodeRef}
      {...listeners}
      aria-label={name}
      style={style}
      className={cn(
        'group animate-rise-in relative cursor-grab touch-manipulation rounded-lg border border-line bg-surface p-3 shadow-xs transition-[border-color,box-shadow,opacity] select-none hover:border-line-strong hover:shadow-panel active:cursor-grabbing',
        // The original stays put, faded, while its copy follows the pointer.
        isDragging && 'opacity-40',
      )}
    >
      <CardBody customer={customer} name={name} />
      <div className="absolute top-2 right-1.5 flex items-center gap-0.5">
        <button
          ref={setActivatorNodeRef}
          type="button"
          {...attributes}
          aria-label={`Drag ${name} to another stage`}
          className="flex size-6 cursor-grab items-center justify-center rounded-md text-fg-faint transition-colors hover:bg-surface-muted hover:text-fg-muted focus-visible:text-fg-muted active:cursor-grabbing [@media(hover:hover)]:opacity-0 [@media(hover:hover)]:group-focus-within:opacity-100 [@media(hover:hover)]:group-hover:opacity-100"
        >
          <GripVertical aria-hidden className="size-3.5" />
        </button>
        <CardMenu customer={customer} name={name} onMove={onMove} />
      </div>
    </article>
  );
}

function CardBody({ customer, name }: { customer: Customer; name: string }) {
  return (
    <>
      <div className="flex min-w-0 items-center gap-2 pr-14">
        <Avatar name={name} size="sm" />
        <p className="min-w-0 truncate text-sm font-medium text-fg">
          {/* A click opens the profile: a drag only starts after the pointer moves 6px. */}
          <CustomerLink id={customer.id}>{name}</CustomerLink>
        </p>
      </div>
      {customer.company && (
        <p className="mt-1.5 truncate pl-8 text-xs text-fg-muted">{customer.company}</p>
      )}
      <div className="mt-2.5 flex items-center justify-between gap-2 pl-8 text-2xs text-fg-subtle">
        <span className="truncate">{SOURCE_LABELS[customer.source]}</span>
        <time dateTime={customer.updatedAt} className="shrink-0">
          Updated {formatRelativeTime(customer.updatedAt)}
        </time>
      </div>
    </>
  );
}

/** The card being dragged, following the pointer (not interactive). */
export function CardPreview({ customer }: { customer: Customer }) {
  const name = `${customer.firstName} ${customer.lastName}`;
  return (
    <div
      data-drag-preview
      className="w-72 rotate-[1.5deg] cursor-grabbing rounded-lg border border-line-strong bg-surface p-3 shadow-popover"
    >
      <CardBody customer={customer} name={name} />
    </div>
  );
}

function CardMenu({
  customer,
  name,
  onMove,
}: {
  customer: Customer;
  name: string;
  onMove: PipelineCardProps['onMove'];
}) {
  return (
    <Menu
      label={`Actions for ${name}`}
      placement="bottom-end"
      trigger={(props, open) => (
        <button
          {...props}
          type="button"
          aria-label={`Actions for ${name}`}
          // Pressing the menu button mustn't start a drag.
          onPointerDown={(e) => e.stopPropagation()}
          className={cn(
            'flex size-6 items-center justify-center rounded-md text-fg-subtle transition-colors hover:bg-surface-muted hover:text-fg',
            open && 'bg-surface-muted text-fg',
          )}
        >
          <Ellipsis aria-hidden className="size-4" />
        </button>
      )}
    >
      <p className="px-2 pt-1 pb-1.5 text-2xs font-medium tracking-wide text-fg-subtle uppercase">
        Move to
      </p>
      {STATUSES.filter((status) => status !== customer.status).map((status) => (
        <MenuItem key={status} onSelect={() => onMove(customer, status)}>
          <span aria-hidden className={cn('ml-1 size-2 rounded-full', STATUS_DOT[status])} />
          {STATUS_LABELS[status]}
        </MenuItem>
      ))}
      <MenuSeparator />
      <MenuLink to={`/customers/${customer.id}`}>
        <ExternalLink aria-hidden />
        Open profile
      </MenuLink>
    </Menu>
  );
}
