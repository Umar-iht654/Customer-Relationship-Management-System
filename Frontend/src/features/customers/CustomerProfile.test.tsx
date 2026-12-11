/**
 * Customer profiles and their contact-history timeline, against a stateful mock API: the
 * timeline endpoint filters, orders and pages like the real one, and dashboard statistics
 * are computed from the stored interactions, so the tests can check every view refreshes.
 * The test user's account time zone is Europe/London.
 */
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { beforeEach, describe, expect, it } from 'vitest';
import type {
  ActivityItem,
  ContactHistoryEntry,
  CreateContactHistoryRequest,
  Customer,
  UpdateContactHistoryRequest,
  UpdateCustomerRequest,
} from '../../api/types.ts';
import { contactStats, customer, customerPage } from '../../test/fixtures.ts';
import { renderApp } from '../../test/render.tsx';
import { apiError, apiUrl, server, signedIn } from '../../test/server.ts';

const GRACE_ID = '00000000-0000-4000-8000-0000000000a1';

interface Store {
  customers: Customer[];
  entries: ContactHistoryEntry[];
  requests: { method: string; path: string; query?: Record<string, string>; body?: unknown }[];
}

let nextEntry = 0;
function entry(overrides: Partial<ContactHistoryEntry> = {}): ContactHistoryEntry {
  nextEntry += 1;
  return {
    id: `00000000-0000-4000-9000-${String(nextEntry).padStart(12, '0')}`,
    customerId: GRACE_ID,
    type: 'CALL',
    summary: 'Catch-up call',
    outcome: null,
    contactDate: '2026-01-05T10:30:00.000Z',
    createdAt: '2026-01-05T11:00:00.000Z',
    updatedAt: '2026-01-05T11:00:00.000Z',
    customer: { id: GRACE_ID, firstName: 'Grace', lastName: 'Hopper', company: 'Navy Labs' },
    ...overrides,
  };
}

function serve(initialEntries: ContactHistoryEntry[]): Store {
  const store: Store = {
    customers: [
      customer({
        id: GRACE_ID,
        firstName: 'Grace',
        lastName: 'Hopper',
        email: 'grace@navy.mil',
        phone: '+1 (555) 0100',
        company: 'Navy Labs',
        status: 'INTERESTED',
        source: 'REFERRAL',
      }),
    ],
    entries: [...initialEntries],
    requests: [],
  };
  const visible = () => store.entries;
  const grace = () => store.customers.find((c) => c.id === GRACE_ID)!;

  server.use(
    signedIn,
    http.get(apiUrl('/customers'), ({ request }) => {
      const deleted = new URL(request.url).searchParams.get('deleted') === 'true';
      return HttpResponse.json(
        customerPage(store.customers.filter((c) => !!c.deletedAt === deleted)),
      );
    }),
    http.get(apiUrl('/customers/:id'), ({ params }) => {
      const found = store.customers.find((c) => c.id === params.id && !c.deletedAt);
      return found
        ? HttpResponse.json({ data: found })
        : apiError(404, 'NOT_FOUND', 'Customer not found');
    }),
    http.patch(apiUrl('/customers/:id'), async ({ request, params }) => {
      const body = (await request.json()) as UpdateCustomerRequest;
      store.requests.push({ method: 'PATCH', path: `/customers/${String(params.id)}`, body });
      Object.assign(grace(), body);
      return HttpResponse.json({ data: grace(), warnings: [] });
    }),
    http.delete(apiUrl('/customers/:id'), ({ params }) => {
      store.requests.push({ method: 'DELETE', path: `/customers/${String(params.id)}` });
      grace().deletedAt = '2026-02-01T00:00:00.000Z';
      return new HttpResponse(null, { status: 204 });
    }),
    http.get(apiUrl('/customers/:id/contact-history'), ({ request, params }) => {
      const query = Object.fromEntries(new URL(request.url).searchParams);
      store.requests.push({
        method: 'GET',
        path: `/customers/${String(params.id)}/contact-history`,
        query,
      });
      const types = query.type?.split(',');
      let list = visible()
        .filter((e) => e.customerId === params.id)
        .filter((e) => !types || types.includes(e.type))
        .filter((e) => !query.from || e.contactDate >= query.from)
        .filter((e) => !query.to || e.contactDate < query.to)
        .sort((a, b) => a.contactDate.localeCompare(b.contactDate));
      if (query.order !== 'asc') list = list.reverse();
      const start = Number(query.cursor ?? 0);
      const limit = Number(query.limit ?? 20);
      const page = list.slice(start, start + limit);
      const hasMore = start + limit < list.length;
      return HttpResponse.json({
        data: page,
        meta: { limit, hasMore, nextCursor: hasMore ? String(start + limit) : null },
      });
    }),
    http.post(apiUrl('/customers/:id/contact-history'), async ({ request, params }) => {
      const body = (await request.json()) as CreateContactHistoryRequest;
      store.requests.push({
        method: 'POST',
        path: `/customers/${String(params.id)}/contact-history`,
        body,
      });
      const created = entry({
        ...body,
        outcome: body.outcome ?? null,
        contactDate: body.contactDate!,
      });
      store.entries.push(created);
      return HttpResponse.json({ data: created }, { status: 201 });
    }),
    http.patch(apiUrl('/contact-history/:id'), async ({ request, params }) => {
      const body = (await request.json()) as UpdateContactHistoryRequest;
      store.requests.push({ method: 'PATCH', path: `/contact-history/${String(params.id)}`, body });
      const target = store.entries.find((e) => e.id === params.id);
      if (!target) return apiError(404, 'NOT_FOUND', 'Contact history entry not found');
      Object.assign(target, body);
      return HttpResponse.json({ data: target });
    }),
    http.delete(apiUrl('/contact-history/:id'), ({ params }) => {
      store.requests.push({ method: 'DELETE', path: `/contact-history/${String(params.id)}` });
      store.entries = store.entries.filter((e) => e.id !== params.id);
      return new HttpResponse(null, { status: 204 });
    }),
    http.get(apiUrl('/dashboard/contact-history'), () =>
      HttpResponse.json({
        data: contactStats({
          interactions: { current: visible().length, previous: 0, change: null },
        }),
      }),
    ),
    http.get(apiUrl('/dashboard/activity'), () => {
      const items: ActivityItem[] = visible().map((e) => ({
        kind: 'CONTACT_RECORDED',
        at: e.contactDate,
        customer: { ...e.customer, status: grace().status },
        contact: { id: e.id, type: e.type, summary: e.summary, outcome: e.outcome },
      }));
      return HttpResponse.json({ data: items });
    }),
  );
  return store;
}

const timeline = () => screen.findByRole('region', { name: 'Contact history' });
// Formatted like the app does, so the tests pass in any locale.
const TZ = 'Europe/London';
const dayHeading = (day: string) =>
  new Intl.DateTimeFormat(undefined, {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(`${day}T00:00:00Z`));
const time = (iso: string) =>
  new Intl.DateTimeFormat(undefined, { timeStyle: 'short', timeZone: TZ }).format(new Date(iso));
const dialog = () => screen.getByRole('dialog');
const notifications = () => screen.getByRole('region', { name: 'Notifications' });
const timelineRequests = (store: Store) =>
  store.requests.filter((r) => r.method === 'GET' && r.path.endsWith('/contact-history'));

let store: Store;
beforeEach(() => {
  store = serve([
    entry({
      type: 'CALL',
      summary: 'Intro call',
      outcome: 'Wants a demo',
      contactDate: '2026-01-05T10:30:00.000Z',
    }),
    entry({ type: 'EMAIL', summary: 'Sent the brochure', contactDate: '2026-01-05T15:00:00.000Z' }),
    entry({
      type: 'MEETING',
      summary: 'Demo at their office',
      contactDate: '2026-01-12T09:00:00.000Z',
    }),
  ]);
});

describe('opening a profile', () => {
  it('opens from the customer list, and "Back" returns to the filtered list', async () => {
    const { user, router } = renderApp('/customers?status=INTERESTED');

    await user.click(
      await within(await screen.findByRole('table')).findByRole('link', { name: 'Grace Hopper' }),
    );

    expect(
      await screen.findByRole('heading', { name: 'Grace Hopper', level: 1 }),
    ).toBeInTheDocument();
    expect(router.state.location.pathname).toBe(`/customers/${GRACE_ID}`);

    // The back link is the page's own (the sidebar's links are outside <main>).
    await user.click(within(screen.getByRole('main')).getByRole('link', { name: 'Customers' }));
    await waitFor(() => expect(router.state.location.search).toBe('?status=INTERESTED'));
    expect(router.state.location.pathname).toBe('/customers');
  });

  it('opens from the dashboard activity, and "Back" returns to the dashboard', async () => {
    const { user, router } = renderApp('/dashboard');
    const feed = await screen.findByRole('region', { name: 'Recent activity' });

    await user.click((await within(feed).findAllByRole('link', { name: 'Grace Hopper' }))[0]!);

    await screen.findByRole('heading', { name: 'Grace Hopper', level: 1 });
    await user.click(within(screen.getByRole('main')).getByRole('link', { name: 'Dashboard' }));
    await waitFor(() => expect(router.state.location.pathname).toBe('/dashboard'));
  });

  it('shows their contact details, company, source and stage', async () => {
    renderApp(`/customers/${GRACE_ID}`);

    const details = await screen.findByRole('region', { name: 'Details' });
    expect(within(details).getByRole('link', { name: 'grace@navy.mil' })).toHaveAttribute(
      'href',
      'mailto:grace@navy.mil',
    );
    expect(within(details).getByRole('link', { name: '+1 (555) 0100' })).toHaveAttribute(
      'href',
      'tel:+15550100',
    );
    expect(details).toHaveTextContent('Navy Labs');
    expect(details).toHaveTextContent('Referral');
    expect(screen.getByRole('combobox', { name: 'Stage for Grace Hopper' })).toHaveValue(
      'INTERESTED',
    );
  });

  it('explains when the customer does not exist or is in the trash', async () => {
    store.customers[0]!.deletedAt = '2026-02-01T00:00:00.000Z';
    renderApp(`/customers/${GRACE_ID}`);

    expect(await screen.findByText('Customer not found')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Look in the trash' })).toHaveAttribute(
      'href',
      '/customers?view=trash',
    );
  });
});

describe('editing the customer from their profile', () => {
  it('saves changes and shows them straight away', async () => {
    const { user } = renderApp(`/customers/${GRACE_ID}`);
    await user.click(await screen.findByRole('button', { name: 'Edit' }));

    const company = within(dialog()).getByRole('textbox', { name: /Company/ });
    await user.clear(company);
    await user.type(company, 'Harvard Computation Lab');
    await user.click(within(dialog()).getByRole('button', { name: 'Save changes' }));

    const details = screen.getByRole('region', { name: 'Details' });
    await waitFor(() => expect(details).toHaveTextContent('Harvard Computation Lab'));
    expect(store.requests).toContainEqual({
      method: 'PATCH',
      path: `/customers/${GRACE_ID}`,
      body: { company: 'Harvard Computation Lab' },
    });
  });

  it('changes the stage in place', async () => {
    const { user } = renderApp(`/customers/${GRACE_ID}`);
    const stage = await screen.findByRole('combobox', { name: 'Stage for Grace Hopper' });

    await user.selectOptions(stage, 'WON');

    expect(stage).toHaveValue('WON');
    await waitFor(() => expect(store.customers[0]!.status).toBe('WON'));
  });

  it('moves them to the trash after confirming, and returns to the list', async () => {
    const { user, router } = renderApp(`/customers/${GRACE_ID}`);
    await user.click(await screen.findByRole('button', { name: 'Move to trash' }));
    await user.click(
      within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Move to trash' }),
    );

    await waitFor(() => expect(router.state.location.pathname).toBe('/customers'));
    expect(notifications()).toHaveTextContent('Grace Hopper moved to the trash');
    expect(screen.queryByText('Customer not found')).not.toBeInTheDocument();
  });
});

describe('the contact history timeline', () => {
  it("lists interactions newest first, grouped by day in the account's time zone", async () => {
    renderApp(`/customers/${GRACE_ID}`);
    const history = await timeline();

    const days = await within(history).findAllByRole('heading', { level: 3 });
    expect(days.map((h) => h.textContent)).toEqual([
      dayHeading('2026-01-12'),
      dayHeading('2026-01-05'),
    ]);
    const jan5 = within(history).getByRole('region', { name: dayHeading('2026-01-05') });
    const items = within(jan5).getAllByRole('listitem');
    expect(items[0]).toHaveTextContent(`Email${time('2026-01-05T15:00:00.000Z')}`);
    expect(items[1]).toHaveTextContent(`Call${time('2026-01-05T10:30:00.000Z')}`);
    expect(items[1]).toHaveTextContent('Intro call');
    expect(items[1]).toHaveTextContent('Outcome: Wants a demo');
  });

  it('records an interaction, then refreshes the timeline and the dashboard', async () => {
    const { user } = renderApp(`/customers/${GRACE_ID}`);
    const history = await timeline();
    await within(history).findByText('Intro call');

    await user.click(within(history).getByRole('button', { name: 'Record interaction' }));
    const form = dialog();
    expect(within(form).getByRole('textbox', { name: /Summary/ })).toHaveFocus();

    // Validation first: no summary, and a date in the future.
    fireEvent.change(within(form).getByLabelText(/When/), {
      target: { value: '2099-01-01T10:00' },
    });
    await user.click(within(form).getByRole('button', { name: 'Record interaction' }));
    expect(within(form).getByRole('textbox', { name: /Summary/ })).toHaveAccessibleDescription(
      expect.stringContaining('Describe what happened'),
    );
    expect(within(form).getByLabelText(/When/)).toHaveAccessibleDescription(
      expect.stringContaining("Can't be in the future"),
    );
    expect(store.requests.filter((r) => r.method === 'POST')).toEqual([]);

    await user.click(within(form).getByRole('radio', { name: 'Meeting' }));
    fireEvent.change(within(form).getByLabelText(/When/), {
      target: { value: '2026-01-20T14:15' },
    });
    await user.type(
      within(form).getByRole('textbox', { name: /Summary/ }),
      'Walked through the proposal',
    );
    await user.type(within(form).getByRole('textbox', { name: /Outcome/ }), 'Signing next week');
    await user.click(within(form).getByRole('button', { name: 'Record interaction' }));

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(store.requests.find((r) => r.method === 'POST')?.body).toEqual({
      type: 'MEETING',
      summary: 'Walked through the proposal',
      outcome: 'Signing next week',
      contactDate: '2026-01-20T14:15:00.000Z', // London is on GMT in January
    });
    expect(await within(history).findByText('Walked through the proposal')).toBeInTheDocument();
    expect(notifications()).toHaveTextContent('Meeting with Grace Hopper recorded');

    // The dashboard counts it too.
    await user.click(screen.getAllByRole('link', { name: 'Dashboard' })[0]!);
    const tile = (await screen.findByRole('heading', { name: 'Interactions', level: 3 })).closest(
      'section',
    )!;
    await waitFor(() => expect(tile).toHaveTextContent('4'));
  });

  it('edits an interaction, sending only what changed', async () => {
    const { user } = renderApp(`/customers/${GRACE_ID}`);
    const history = await timeline();
    await user.click(await within(history).findByRole('button', { name: /Edit email on/ }));

    const summary = within(dialog()).getByRole('textbox', { name: /Summary/ });
    expect(summary).toHaveValue('Sent the brochure');
    await user.clear(summary);
    await user.type(summary, 'Sent the brochure and price list');
    await user.click(within(dialog()).getByRole('button', { name: 'Save changes' }));

    expect(
      await within(history).findByText('Sent the brochure and price list'),
    ).toBeInTheDocument();
    expect(store.requests.find((r) => r.method === 'PATCH')).toMatchObject({
      body: { summary: 'Sent the brochure and price list' },
    });
  });

  it("deletes an interaction after a confirmation that says it can't be undone", async () => {
    const { user } = renderApp(`/customers/${GRACE_ID}`);
    const history = await timeline();
    await user.click(await within(history).findByRole('button', { name: /Delete meeting on/ }));

    const confirm = screen.getByRole('alertdialog', { name: 'Delete this meeting?' });
    expect(confirm).toHaveAccessibleDescription(/You can't undo this/);
    expect(within(confirm).getByRole('button', { name: 'Cancel' })).toHaveFocus();
    await user.click(within(confirm).getByRole('button', { name: 'Delete' }));

    await waitFor(() =>
      expect(within(history).queryByText('Demo at their office')).not.toBeInTheDocument(),
    );
    expect(store.requests.filter((r) => r.method === 'DELETE')).toHaveLength(1);
    expect(notifications()).toHaveTextContent('Meeting deleted');
  });

  it('filters by interaction type, keeping the filter in the URL', async () => {
    const { user, router } = renderApp(`/customers/${GRACE_ID}`);
    const history = await timeline();
    await within(history).findByText('Intro call');

    const types = within(history).getByRole('group', { name: 'Interaction types' });
    await user.click(within(types).getByRole('button', { name: 'Email' }));
    await user.click(within(types).getByRole('button', { name: 'Call' }));

    await waitFor(() =>
      expect(within(history).queryByText('Demo at their office')).not.toBeInTheDocument(),
    );
    expect(within(history).getByText('Intro call')).toBeInTheDocument();
    expect(timelineRequests(store).at(-1)?.query?.type).toBe('CALL,EMAIL');
    expect(router.state.location.search).toBe('?type=CALL%2CEMAIL');
    expect(within(types).getByRole('button', { name: 'All types' })).toHaveAttribute(
      'aria-pressed',
      'false',
    );
  });

  it('filters by date range in the account time zone, including the whole end day', async () => {
    const { user } = renderApp(`/customers/${GRACE_ID}`);
    const history = await timeline();
    await within(history).findByText('Intro call');

    fireEvent.change(within(history).getByLabelText('From'), { target: { value: '2026-01-06' } });
    fireEvent.change(within(history).getByLabelText('To'), { target: { value: '2026-01-12' } });

    await waitFor(() => expect(within(history).queryByText('Intro call')).not.toBeInTheDocument());
    expect(within(history).getByText('Demo at their office')).toBeInTheDocument();
    expect(timelineRequests(store).at(-1)?.query).toMatchObject({
      from: '2026-01-06T00:00:00.000Z',
      to: '2026-01-13T00:00:00.000Z', // the start of the day after: the 12th is included
    });

    await user.click(within(history).getByRole('button', { name: 'Clear filters' }));
    expect(await within(history).findByText('Intro call')).toBeInTheDocument();
  });

  it("doesn't search with a start date after the end date", async () => {
    renderApp(`/customers/${GRACE_ID}`);
    const history = await timeline();
    await within(history).findByText('Intro call');
    fireEvent.change(within(history).getByLabelText('From'), { target: { value: '2026-02-01' } });
    fireEvent.change(within(history).getByLabelText('To'), { target: { value: '2026-01-01' } });

    expect(
      await within(history).findByText("The start date can't be after the end date"),
    ).toBeInTheDocument();
    expect(within(history).getByLabelText('From')).toHaveAttribute('aria-invalid', 'true');
    // The impossible range is never sent to the API.
    expect(timelineRequests(store).some((r) => r.query?.to === '2026-01-02T00:00:00.000Z')).toBe(
      false,
    );
  });

  it('can show oldest first', async () => {
    const { user } = renderApp(`/customers/${GRACE_ID}`);
    const history = await timeline();
    await within(history).findByText('Intro call');

    await user.selectOptions(within(history).getByRole('combobox', { name: 'Order' }), 'asc');

    await waitFor(() => {
      const days = within(history).getAllByRole('heading', { level: 3 });
      expect(days[0]).toHaveTextContent(dayHeading('2026-01-05'));
    });
    expect(timelineRequests(store).at(-1)?.query?.order).toBe('asc');
  });

  it('loads older interactions a page at a time', async () => {
    store.entries = Array.from({ length: 25 }, (_, i) =>
      entry({
        summary: `Note ${i + 1}`,
        contactDate: new Date(Date.UTC(2026, 0, 1 + i, 12)).toISOString(),
      }),
    );
    const { user } = renderApp(`/customers/${GRACE_ID}`);
    const history = await timeline();

    expect(await within(history).findByText('Note 25')).toBeInTheDocument();
    expect(within(history).queryByText('Note 5')).not.toBeInTheDocument();

    await user.click(within(history).getByRole('button', { name: 'Load older interactions' }));

    expect(await within(history).findByText('Note 1')).toBeInTheDocument();
    expect(within(history).getByText('Note 25')).toBeInTheDocument(); // the first page stays
    expect(timelineRequests(store).at(-1)?.query?.cursor).toBe('20');
    expect(within(history).queryByRole('button', { name: /Load older/ })).not.toBeInTheDocument();
  });

  it('invites recording the first interaction when there are none', async () => {
    store.entries = [];
    renderApp(`/customers/${GRACE_ID}`);

    expect(await within(await timeline()).findByText('No interactions yet')).toBeInTheDocument();
  });
});
