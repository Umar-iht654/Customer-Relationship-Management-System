import type { InfiniteData } from '@tanstack/react-query';
import { describe, expect, it } from 'vitest';
import { customer, customerPage } from '../../test/fixtures.ts';
import type { ColumnPage } from './api.ts';
import { addCard, columnTotal, removeCard } from './boardCache.ts';

const ada = customer({ firstName: 'Ada' });
const bob = customer({ firstName: 'Bob' });
const cy = customer({ firstName: 'Cy' });

/** Two loaded pages of a column holding 30 customers. */
const column = (): InfiniteData<ColumnPage> => ({
  pages: [
    customerPage([ada, bob], { page: 1, pageSize: 2, total: 30 }),
    customerPage([cy], { page: 2, pageSize: 2, total: 30 }),
  ],
  pageParams: [1, 2],
});

describe('board cache updates', () => {
  it('removes a card from whichever page holds it, and counts one fewer', () => {
    const next = removeCard(column(), cy.id);
    expect(next.pages.flatMap((p) => p.data.map((c) => c.firstName))).toEqual(['Ada', 'Bob']);
    expect(columnTotal(next)).toBe(29);
    expect(next.pages.every((p) => p.meta.total === 29)).toBe(true);
  });

  it('leaves the column alone when the card is not in it', () => {
    const before = column();
    expect(removeCard(before, 'someone-else')).toBe(before);
  });

  it('adds a card at the top (most recently updated), and counts one more', () => {
    const dee = customer({ firstName: 'Dee' });
    const next = addCard(column(), dee);
    expect(next.pages[0]!.data.map((c) => c.firstName)).toEqual(['Dee', 'Ada', 'Bob']);
    expect(columnTotal(next)).toBe(31);
  });

  it('never adds the same card twice', () => {
    const before = column();
    expect(addCard(before, ada)).toBe(before);
  });

  it('has no total before the column loads', () => {
    expect(columnTotal(undefined)).toBeUndefined();
  });
});
