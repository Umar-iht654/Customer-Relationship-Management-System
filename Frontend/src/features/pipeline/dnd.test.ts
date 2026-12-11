import type { ClientRect, KeyboardCoordinateGetter, UniqueIdentifier } from '@dnd-kit/core';
import { describe, expect, it } from 'vitest';
import { customer } from '../../test/fixtures.ts';
import { announcements, columnCoordinates, dropTarget } from './dnd.ts';

const rect = (left: number): ClientRect => ({
  left,
  top: 100,
  width: 280,
  height: 600,
  right: left + 280,
  bottom: 700,
});

/** Columns 300px apart, in DOM order different from screen order (to check sorting). */
const STAGES = ['CONTACTED', 'NEW_LEAD', 'INTERESTED'] as const;
const LEFTS = { NEW_LEAD: 0, CONTACTED: 300, INTERESTED: 600 } as const;

function move(code: string, cardLeft: number, overId: UniqueIdentifier | null) {
  const droppableRects = new Map<UniqueIdentifier, ClientRect>(
    STAGES.map((s) => [s, rect(LEFTS[s])]),
  );
  const event = { code, preventDefault: () => undefined } as KeyboardEvent;
  const args = {
    active: 'card',
    currentCoordinates: { x: cardLeft, y: 150 },
    context: {
      droppableRects,
      droppableContainers: { getEnabled: () => STAGES.map((id) => ({ id })) },
      collisionRect: { ...rect(cardLeft), width: 260, height: 80, top: 150, bottom: 230 },
      over: overId === null ? null : { id: overId },
    },
  } as unknown as Parameters<KeyboardCoordinateGetter>[1];
  return columnCoordinates(event, args);
}

describe('keyboard dragging between columns', () => {
  it('jumps to the centre of the next or previous column, in screen order', () => {
    // Over New lead (x 0): Right goes to Contacted (300), centred: 300 + (280 - 260) / 2.
    expect(move('ArrowRight', 10, 'NEW_LEAD')).toEqual({ x: 310, y: 150 });
    expect(move('ArrowLeft', 310, 'CONTACTED')).toEqual({ x: 10, y: 150 });
  });

  it('works out the current column from the card position when not over one yet', () => {
    expect(move('ArrowRight', 310, null)).toEqual({ x: 610, y: 150 });
  });

  it('stops at the ends, and ignores Up / Down', () => {
    expect(move('ArrowLeft', 10, 'NEW_LEAD')).toBeUndefined();
    expect(move('ArrowRight', 610, 'INTERESTED')).toBeUndefined();
    expect(move('ArrowDown', 10, 'NEW_LEAD')).toBeUndefined();
  });
});

describe('drops and announcements', () => {
  const grace = customer({ firstName: 'Grace', lastName: 'Hopper', status: 'NEW_LEAD' });
  const active = { id: grace.id, data: { current: { customer: grace } } } as never;
  const over = (id: string) => ({ id, data: { current: undefined } }) as never;

  it('only accepts drops on a stage column', () => {
    expect(dropTarget('WON')).toBe('WON');
    expect(dropTarget('somewhere')).toBeNull();
    expect(dropTarget(undefined)).toBeNull();
  });

  it('describes each step in words', () => {
    expect(announcements.onDragStart({ active })).toBe('Picked up Grace Hopper, in New lead.');
    expect(announcements.onDragOver({ active, over: over('WON') })).toBe(
      'Grace Hopper is over Won.',
    );
    expect(announcements.onDragEnd({ active, over: over('WON') })).toBe(
      'Grace Hopper moved to Won.',
    );
    expect(announcements.onDragEnd({ active, over: over('NEW_LEAD') })).toBe(
      'Grace Hopper was not moved.',
    );
    expect(announcements.onDragCancel({ active, over: null })).toBe(
      'Moving Grace Hopper was cancelled.',
    );
  });
});
