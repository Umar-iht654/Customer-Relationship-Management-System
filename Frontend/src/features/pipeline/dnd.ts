import type {
  Announcements,
  KeyboardCoordinateGetter,
  ScreenReaderInstructions,
  UniqueIdentifier,
} from '@dnd-kit/core';
import type { Customer, CustomerStatus } from '../../api/types.ts';
import { isStatus, STATUS_LABELS } from '../customers/labels.ts';

/** What a draggable card carries, so a drop knows who moved. */
export interface CardData {
  customer: Customer;
}

const cardData = (data: unknown) => (data as { current?: CardData } | undefined)?.current;

/** A column's label from its droppable id (the stage). */
const stageLabel = (id: UniqueIdentifier | undefined) =>
  id !== undefined && isStatus(id) ? STATUS_LABELS[id] : undefined;

const nameOf = (customer: Customer | undefined) =>
  customer ? `${customer.firstName} ${customer.lastName}` : 'The customer';

/**
 * Keyboard dragging between columns. The default nudges the card 25px per key press; here
 * Left / Right jump it to the centre of the previous / next column (in screen order), and
 * Up / Down do nothing, since a column has no manual order.
 */
export const columnCoordinates: KeyboardCoordinateGetter = (
  event,
  { context: { droppableRects, droppableContainers, collisionRect, over } },
) => {
  if (event.code !== 'ArrowRight' && event.code !== 'ArrowLeft') return undefined;
  event.preventDefault();
  if (!collisionRect) return undefined;

  const columns = droppableContainers
    .getEnabled()
    .map((container) => ({ id: container.id, rect: droppableRects.get(container.id) }))
    .filter((c): c is { id: UniqueIdentifier; rect: NonNullable<typeof c.rect> } => !!c.rect)
    .sort((a, b) => a.rect.left - b.rect.left);

  const centre = collisionRect.left + collisionRect.width / 2;
  const current =
    columns.findIndex((c) => c.id === over?.id) >= 0
      ? columns.findIndex((c) => c.id === over?.id)
      : columns.findIndex((c) => centre >= c.rect.left && centre <= c.rect.left + c.rect.width);
  const target = columns[current + (event.code === 'ArrowRight' ? 1 : -1)];
  if (!target) return undefined;

  return {
    x: target.rect.left + (target.rect.width - collisionRect.width) / 2,
    y: Math.max(collisionRect.top, target.rect.top + 48),
  };
};

export const screenReaderInstructions: ScreenReaderInstructions = {
  draggable:
    'To move this customer to another stage, press Space or Enter to pick them up, the left ' +
    'and right arrow keys to choose a stage, then Space or Enter to drop, or Escape to cancel.',
};

/** What's announced while dragging, in plain words. */
export const announcements: Announcements = {
  onDragStart: ({ active }) => {
    const customer = cardData(active.data)?.customer;
    return `Picked up ${nameOf(customer)}, in ${customer ? STATUS_LABELS[customer.status] : 'their stage'}.`;
  },
  onDragOver: ({ active, over }) => {
    const name = nameOf(cardData(active.data)?.customer);
    const stage = stageLabel(over?.id);
    return stage ? `${name} is over ${stage}.` : `${name} is not over a stage.`;
  },
  onDragEnd: ({ active, over }) => {
    const customer = cardData(active.data)?.customer;
    const stage = stageLabel(over?.id);
    if (!stage || over?.id === customer?.status) return `${nameOf(customer)} was not moved.`;
    return `${nameOf(customer)} moved to ${stage}.`;
  },
  onDragCancel: ({ active }) => `Moving ${nameOf(cardData(active.data)?.customer)} was cancelled.`,
};

/** The stage a drop landed on, or null if it wasn't over a column. */
export function dropTarget(overId: UniqueIdentifier | undefined): CustomerStatus | null {
  return overId !== undefined && isStatus(overId) ? overId : null;
}
