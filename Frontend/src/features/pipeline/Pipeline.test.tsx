/**
 * The pipeline board, against a stateful mock API: `/customers` filters by stage, search and
 * source and orders by last update like the real one, and `PATCH /customers/:id` changes the
 * stored stage, so the tests check what really persists and what the board shows.
 */
import { act, screen, waitFor, within } from '@testing-library/react';
import { delay, http, HttpResponse } from 'msw';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Customer, UpdateCustomerRequest } from '../../api/types.ts';
import { customer, customerPage } from '../../test/fixtures.ts';
import { renderApp } from '../../test/render.tsx';
import { apiError, apiUrl, server, signedIn } from '../../test/server.ts';

interface Store {
  customers: Customer[];
  patches: { id: string; body: UpdateCustomerRequest }[];
  queries: URLSearchParams[];
}

let tick = 0;
const updated = () => new Date(Date.UTC(2026, 2, 1) + (tick += 60_000)).toISOString();

function serve(customers: Customer[], patchDelay = 0): Store {
  const store: Store = { customers: [...customers], patches: [], queries: [] };
  server.use(
    signedIn,
    http.get(apiUrl('/customers'), ({ request }) => {
      const query = new URL(request.url).searchParams;
      store.queries.push(query);
      const q = query.get('q')?.toLowerCase();
      const list = store.customers
        .filter((c) => !query.get('status') || c.status === query.get('status'))
        .filter((c) => !query.get('source') || c.source === query.get('source'))
        .filter((c) => !q || `${c.firstName} ${c.lastName} ${c.company}`.toLowerCase().includes(q))
        .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
      const page = Number(query.get('page') ?? 1);
      const pageSize = Number(query.get('pageSize') ?? 20);
      return HttpResponse.json(
        customerPage(list.slice((page - 1) * pageSize, page * pageSize), {
          page,
          pageSize,
          total: list.length,
        }),
      );
    }),
    http.patch(apiUrl('/customers/:id'), async ({ request, params }) => {
      const body = (await request.json()) as UpdateCustomerRequest;
      store.patches.push({ id: String(params.id), body });
      if (patchDelay) await delay(patchDelay);
      const found = store.customers.find((c) => c.id === params.id)!;
      Object.assign(found, body, { updatedAt: updated() });
      return HttpResponse.json({ data: found, warnings: [] });
    }),
  );
  return store;
}

const people = () => [
  customer({
    firstName: 'Grace',
    lastName: 'Hopper',
    company: 'Navy Labs',
    status: 'NEW_LEAD',
    updatedAt: updated(),
  }),
  customer({
    firstName: 'Alan',
    lastName: 'Turing',
    company: null,
    status: 'NEW_LEAD',
    updatedAt: updated(),
  }),
  customer({
    firstName: 'Ada',
    lastName: 'Lovelace',
    company: 'Engines Ltd',
    status: 'INTERESTED',
    source: 'WEBSITE',
    updatedAt: updated(),
  }),
  customer({
    firstName: 'Linus',
    lastName: 'Torvalds',
    company: null,
    status: 'WON',
    updatedAt: updated(),
  }),
];

const column = (label: string) => screen.getByRole('region', { name: new RegExp(`^${label}`) });
const names = (label: string) =>
  within(column(label))
    .queryAllByRole('article')
    .map((card) => card.getAttribute('aria-label'));
const notifications = () => screen.getByRole('region', { name: 'Notifications' });
const loaded = () => screen.findByRole('article', { name: 'Grace Hopper' });

beforeEach(() => {
  localStorage.clear();
});

describe('the pipeline board', () => {
  it('shows a column per stage, in pipeline order, with counts and cards', async () => {
    serve(people());
    renderApp('/pipeline');
    await loaded();

    const board = screen.getByRole('region', { name: 'Pipeline stages' });
    const headings = within(board)
      .getAllByRole('heading', { level: 2 })
      .map((h) => h.textContent);
    expect(headings).toEqual([
      'New lead, 2',
      'Contacted, 0',
      'Interested, 1',
      'Proposal sent, 0',
      'Won, 1',
      'Lost, 0',
    ]);
    // Most recently updated first.
    expect(names('New lead')).toEqual(['Alan Turing', 'Grace Hopper']);
    expect(names('Interested')).toEqual(['Ada Lovelace']);
    expect(within(column('Contacted')).getByText('No customers in this stage')).toBeInTheDocument();
    const card = screen.getByRole('article', { name: 'Ada Lovelace' });
    expect(card).toHaveTextContent('Engines Ltd');
    expect(card).toHaveTextContent('Website');
    expect(within(card).getByRole('link', { name: 'Ada Lovelace' })).toHaveAttribute(
      'href',
      expect.stringMatching(/^\/customers\//),
    );
    expect(await screen.findByText('4 customers')).toBeInTheDocument();
  });

  it('moves a card with its menu: at once on screen, then saved through the API', async () => {
    const store = serve(people(), 150);
    const { user } = renderApp('/pipeline');
    const grace = await loaded();

    await user.click(within(grace).getByRole('button', { name: 'Actions for Grace Hopper' }));
    await user.click(screen.getByRole('menuitem', { name: 'Proposal sent' }));

    // Optimistic: already in the new column, before the API has answered.
    expect(names('Proposal sent')).toEqual(['Grace Hopper']);
    expect(names('New lead')).toEqual(['Alan Turing']);
    expect(within(column('Proposal sent')).getByRole('heading')).toHaveTextContent(
      'Proposal sent, 1',
    );

    await waitFor(() =>
      expect(notifications()).toHaveTextContent('Grace Hopper moved to Proposal sent'),
    );
    expect(store.patches).toEqual([
      { id: store.customers[0]!.id, body: { status: 'PROPOSAL_SENT' } },
    ]);
    expect(store.customers[0]!.status).toBe('PROPOSAL_SENT');
  });

  it('undoes a move from the notification', async () => {
    const store = serve(people());
    const { user } = renderApp('/pipeline');
    const grace = await loaded();

    await user.click(within(grace).getByRole('button', { name: 'Actions for Grace Hopper' }));
    await user.click(screen.getByRole('menuitem', { name: 'Won' }));
    await waitFor(() => expect(notifications()).toHaveTextContent('moved to Won'));
    await user.click(within(notifications()).getByRole('button', { name: 'Undo' }));

    await waitFor(() => expect(store.customers[0]!.status).toBe('NEW_LEAD'));
    expect(store.patches.map((p) => p.body.status)).toEqual(['WON', 'NEW_LEAD']);
    await waitFor(() => expect(names('New lead')).toContain('Grace Hopper'));
    expect(names('Won')).toEqual(['Linus Torvalds']);
  });

  it('reaches Undo from the keyboard with Alt+N, which also stops it timing out', async () => {
    const store = serve(people());
    const { user } = renderApp('/pipeline');
    const grace = await loaded();

    await user.click(within(grace).getByRole('button', { name: 'Actions for Grace Hopper' }));
    await user.click(screen.getByRole('menuitem', { name: 'Won' }));
    await waitFor(() => expect(notifications()).toHaveTextContent('moved to Won'));

    await user.keyboard('{Alt>}n{/Alt}');
    expect(within(notifications()).getByRole('button', { name: 'Undo' })).toHaveFocus();
    await user.keyboard('{Enter}');
    await waitFor(() => expect(store.customers[0]!.status).toBe('NEW_LEAD'));
  });

  it('undoes to the original stage even after the card was moved again', async () => {
    const store = serve(people());
    const { user } = renderApp('/pipeline');

    await user.click(
      within(await loaded()).getByRole('button', { name: 'Actions for Grace Hopper' }),
    );
    await user.click(screen.getByRole('menuitem', { name: 'Contacted' }));
    await waitFor(() => expect(names('Contacted')).toEqual(['Grace Hopper']));
    const firstUndo = within(notifications()).getAllByRole('button', { name: 'Undo' })[0]!;

    const moved = screen.getByRole('article', { name: 'Grace Hopper' });
    await user.click(within(moved).getByRole('button', { name: 'Actions for Grace Hopper' }));
    await user.click(screen.getByRole('menuitem', { name: 'Won' }));
    await waitFor(() => expect(names('Won')).toContain('Grace Hopper'));

    await user.click(firstUndo); // undo the first move (New lead -> Contacted)
    await waitFor(() => expect(store.customers[0]!.status).toBe('NEW_LEAD'));
    await waitFor(() => expect(names('New lead')).toContain('Grace Hopper'));
    // Shown in one column only, not left behind in Won.
    expect(names('Won')).toEqual(['Linus Torvalds']);
    expect(names('Contacted')).toEqual([]);
  });

  it('puts the card back and explains when the API refuses the move', async () => {
    serve(people());
    server.use(
      http.patch(apiUrl('/customers/:id'), () =>
        apiError(409, 'CONFLICT', 'Customer was changed elsewhere'),
      ),
    );
    const { user } = renderApp('/pipeline');
    const grace = await loaded();

    await user.click(within(grace).getByRole('button', { name: 'Actions for Grace Hopper' }));
    await user.click(screen.getByRole('menuitem', { name: 'Lost' }));

    await waitFor(() => expect(notifications()).toHaveTextContent("Couldn't move Grace Hopper"));
    expect(notifications()).toHaveTextContent('Customer was changed elsewhere');
    await waitFor(() => expect(names('New lead')).toContain('Grace Hopper'));
    expect(names('Lost')).toEqual([]);
  });

  it("only offers the other stages in a card's menu, and opens the profile", async () => {
    serve(people());
    const { user, router } = renderApp('/pipeline');
    const ada = await screen.findByRole('article', { name: 'Ada Lovelace' });

    await user.click(within(ada).getByRole('button', { name: 'Actions for Ada Lovelace' }));
    const menu = screen.getByRole('menu', { name: 'Actions for Ada Lovelace' });
    const items = within(menu)
      .getAllByRole('menuitem')
      .map((i) => i.textContent);
    expect(items).toEqual([
      'New lead',
      'Contacted',
      'Proposal sent',
      'Won',
      'Lost',
      'Open profile',
    ]);

    await user.click(within(menu).getByRole('menuitem', { name: 'Open profile' }));
    await waitFor(() => expect(router.state.location.pathname).toMatch(/^\/customers\//));
  });

  it('narrows every column by search and source, kept in the URL', async () => {
    const store = serve(people());
    const { user, router } = renderApp('/pipeline');
    await loaded();

    await user.type(screen.getByRole('searchbox', { name: 'Search the pipeline' }), 'engines');
    await waitFor(() => expect(names('New lead')).toEqual([]));
    expect(names('Interested')).toEqual(['Ada Lovelace']);
    expect(router.state.location.search).toBe('?q=engines');
    expect(await screen.findByText('1 matching')).toBeInTheDocument();

    await user.clear(screen.getByRole('searchbox', { name: 'Search the pipeline' }));
    await user.selectOptions(screen.getByRole('combobox', { name: 'Source' }), 'WEBSITE');
    await waitFor(() => expect(router.state.location.search).toBe('?source=WEBSITE'));
    await waitFor(() => expect(names('New lead')).toEqual([]));
    // Every column asked the API for the same filter.
    const lastSix = store.queries.slice(-6);
    expect(lastSix.every((q) => q.get('source') === 'WEBSITE')).toBe(true);
    expect(new Set(lastSix.map((q) => q.get('status'))).size).toBe(6);
  });

  it('collapses a column to a strip, and remembers it', async () => {
    serve(people());
    const { user, unmount } = renderApp('/pipeline');
    await loaded();

    await user.click(screen.getByRole('button', { name: 'Collapse Lost' }));
    expect(screen.getByRole('button', { name: 'Expand Lost' })).toHaveAttribute(
      'aria-expanded',
      'false',
    );
    expect(
      within(column('Lost')).queryByText('No customers in this stage'),
    ).not.toBeInTheDocument();

    unmount();
    renderApp('/pipeline');
    expect(await screen.findByRole('button', { name: 'Expand Lost' })).toBeInTheDocument();
  });

  it('is reachable from the sidebar and from the customer list', async () => {
    serve(people());
    renderApp('/customers');
    const nav = (await screen.findAllByRole('navigation', { name: 'Main' }))[0]!;
    expect(within(nav).getByRole('link', { name: 'Pipeline' })).toHaveAttribute(
      'href',
      '/pipeline',
    );
    expect(await screen.findByRole('link', { name: 'Board view' })).toHaveAttribute(
      'href',
      '/pipeline',
    );
  });
});

describe('dragging with the keyboard', () => {
  // jsdom has no layout, so give the columns and cards real positions for dnd-kit to measure:
  // columns 300px apart, cards inside their column.
  const ORDER = ['NEW_LEAD', 'CONTACTED', 'INTERESTED', 'PROPOSAL_SENT', 'WON', 'LOST'];
  const box = (left: number, top: number, width: number, height: number) =>
    ({
      left,
      top,
      width,
      height,
      right: left + width,
      bottom: top + height,
      x: left,
      y: top,
      toJSON: () => ({}),
    }) as DOMRect;

  beforeEach(() => {
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (
      this: Element,
    ) {
      // The floating copy of a dragged card starts where Grace's card is (first column).
      if (this.closest('[data-drag-preview]')) return box(10, 110, 260, 80);
      const stage = this.closest('[data-stage]')?.getAttribute('data-stage');
      const index = stage ? ORDER.indexOf(stage) : -1;
      if (index < 0) return box(0, 0, 0, 0); // what jsdom gives everything else
      if (this.hasAttribute('data-stage')) return box(index * 300, 100, 280, 600);
      return box(index * 300 + 10, 110, 260, 80); // a card (or part of one) in that column
    });
  });
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('picks a card up, moves it right one stage, and drops it there', async () => {
    const store = serve(people());
    const { user } = renderApp('/pipeline');
    const grace = await loaded();

    const handle = within(grace).getByRole('button', {
      name: 'Drag Grace Hopper to another stage',
    });
    handle.focus();
    await user.keyboard('[Space]');
    await act(async () => {
      await user.keyboard('[ArrowRight]');
    });
    await user.keyboard('[Space]');

    await waitFor(() => expect(store.patches).toHaveLength(1));
    expect(store.patches[0]!.body).toEqual({ status: 'CONTACTED' });
    await waitFor(() => expect(names('Contacted')).toEqual(['Grace Hopper']));
  });

  it('cancels with Escape, leaving the customer where they were', async () => {
    const store = serve(people());
    const { user } = renderApp('/pipeline');
    const grace = await loaded();

    within(grace).getByRole('button', { name: 'Drag Grace Hopper to another stage' }).focus();
    await user.keyboard('[Space]');
    await act(async () => {
      await user.keyboard('[ArrowRight]');
    });
    await user.keyboard('[Escape]');

    expect(store.patches).toEqual([]);
    expect(names('New lead')).toContain('Grace Hopper');
  });
});
