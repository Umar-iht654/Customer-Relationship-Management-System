import { screen, waitFor, within } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { beforeEach, describe, expect, it } from 'vitest';
import { customer, customerPage } from '../../test/fixtures.ts';
import { renderApp } from '../../test/render.tsx';
import { apiError, apiUrl, server, signedIn } from '../../test/server.ts';

/** Records the query string of every customer-list request and answers with `respond`. */
function listCustomers(respond: (query: URLSearchParams) => ReturnType<typeof customerPage>) {
  const queries: URLSearchParams[] = [];
  server.use(
    http.get(apiUrl('/customers'), ({ request }) => {
      const query = new URL(request.url).searchParams;
      queries.push(query);
      return HttpResponse.json(respond(query));
    }),
  );
  return queries;
}

const grace = customer({
  firstName: 'Grace',
  lastName: 'Hopper',
  company: 'Navy Labs',
  email: 'grace@example.com',
  status: 'WON',
  source: 'REFERRAL',
});
const alan = customer({
  firstName: 'Alan',
  lastName: 'Turing',
  company: null,
  email: 'alan@example.com',
  status: 'NEW_LEAD',
  source: 'WEBSITE',
});

beforeEach(() => server.use(signedIn));

describe('customers page', () => {
  it('lists customers with their stage, source and details', async () => {
    listCustomers(() => customerPage([grace, alan]));
    renderApp('/customers');

    const table = await screen.findByRole('table');
    const graceRow = within(table).getByText('Grace Hopper').closest('tr')!;
    expect(within(graceRow).getByText('Navy Labs')).toBeInTheDocument();
    expect(within(graceRow).getByText('grace@example.com')).toBeInTheDocument();
    expect(within(graceRow).getByText('Won')).toBeInTheDocument();
    expect(within(graceRow).getByText('Referral')).toBeInTheDocument();
    expect(screen.getByText('2 in total')).toBeInTheDocument();
  });

  it('asks the API for the newest customers first, 20 at a time', async () => {
    const queries = listCustomers(() => customerPage([grace]));
    renderApp('/customers');

    await screen.findByRole('table');
    expect(Object.fromEntries(queries[0]!)).toEqual({
      sort: 'createdAt',
      order: 'desc',
      page: '1',
      pageSize: '20',
    });
  });

  it('searches once typing pauses, and keeps the search in the URL', async () => {
    const queries = listCustomers((query) =>
      customerPage(query.get('q') === 'grace' ? [grace] : [grace, alan]),
    );
    const { user, router } = renderApp('/customers');
    await screen.findByRole('table');

    await user.type(screen.getByRole('searchbox', { name: 'Search customers' }), 'grace');

    await waitFor(() => expect(router.state.location.search).toBe('?q=grace'));
    await waitFor(() =>
      expect(within(screen.getByRole('table')).queryByText('Alan Turing')).not.toBeInTheDocument(),
    );
    // One request for the finished word, not one per keystroke.
    expect(queries.filter((q) => q.has('q')).map((q) => q.get('q'))).toEqual(['grace']);
  });

  it('filters by stage and source, and sorts', async () => {
    const queries = listCustomers(() => customerPage([grace]));
    const { user, router } = renderApp('/customers');
    await screen.findByRole('table');

    await user.selectOptions(screen.getByRole('combobox', { name: 'Pipeline stage' }), 'WON');
    await user.selectOptions(screen.getByRole('combobox', { name: 'Source' }), 'REFERRAL');
    await user.selectOptions(screen.getByRole('combobox', { name: 'Sort by' }), 'name-asc');

    await waitFor(() =>
      expect(Object.fromEntries(queries.at(-1)!)).toMatchObject({
        status: 'WON',
        source: 'REFERRAL',
        sort: 'name',
        order: 'asc',
      }),
    );
    expect(router.state.location.search).toBe('?status=WON&source=REFERRAL&sort=name-asc');
  });

  it('restores filters from the URL', async () => {
    const queries = listCustomers(() => customerPage([grace]));
    renderApp('/customers?status=WON&q=navy&page=2');

    await screen.findByRole('table');
    expect(Object.fromEntries(queries[0]!)).toMatchObject({ status: 'WON', q: 'navy', page: '2' });
    expect(screen.getByRole('searchbox')).toHaveValue('navy');
    expect(screen.getByRole('combobox', { name: 'Pipeline stage' })).toHaveValue('WON');
  });

  it('ignores invalid filter values in the URL', async () => {
    const queries = listCustomers(() => customerPage([grace]));
    renderApp('/customers?status=BOGUS&sort=nope&page=-3');

    await screen.findByRole('table');
    expect(Object.fromEntries(queries[0]!)).toEqual({
      sort: 'createdAt',
      order: 'desc',
      page: '1',
      pageSize: '20',
    });
  });

  it('pages through results', async () => {
    const queries = listCustomers((query) =>
      customerPage([query.get('page') === '2' ? alan : grace], {
        page: Number(query.get('page')),
        total: 25,
      }),
    );
    const { user } = renderApp('/customers');
    await screen.findByText('Showing', { exact: false });

    expect(screen.getByRole('navigation', { name: 'Pagination' })).toHaveTextContent(
      'Showing 1–20 of 25',
    );
    expect(screen.getByRole('button', { name: 'Previous page' })).toBeDisabled();

    await user.click(screen.getByRole('button', { name: 'Next page' }));

    await waitFor(() =>
      expect(within(screen.getByRole('table')).getByText('Alan Turing')).toBeInTheDocument(),
    );
    expect(queries.at(-1)?.get('page')).toBe('2');
    expect(screen.getByRole('navigation', { name: 'Pagination' })).toHaveTextContent(
      'Showing 21–25 of 25',
    );
    expect(screen.getByRole('button', { name: 'Next page' })).toBeDisabled();
  });

  it('offers to clear filters when nothing matches', async () => {
    listCustomers((query) => customerPage(query.has('status') ? [] : [grace]));
    const { user, router } = renderApp('/customers?status=LOST');

    expect(await screen.findByText('No customers match your filters')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Clear filters' }));

    expect(await screen.findByRole('table')).toBeInTheDocument();
    expect(router.state.location.search).toBe('');
  });

  it('says so when there are no customers at all', async () => {
    listCustomers(() => customerPage([]));
    renderApp('/customers');

    expect(await screen.findByText('No customers yet')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Clear filters' })).not.toBeInTheDocument();
  });

  it('shows an error with a retry when the list fails to load', async () => {
    // (A 429 isn't retried, so the error shows straight away.)
    server.use(
      http.get(apiUrl('/customers'), () => apiError(429, 'RATE_LIMITED', 'Too many requests')),
    );
    renderApp('/customers');

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent("Couldn't load customers");
    expect(alert).toHaveTextContent('Too many requests');
    expect(within(alert).getByRole('button', { name: 'Try again' })).toBeInTheDocument();
  });
});
