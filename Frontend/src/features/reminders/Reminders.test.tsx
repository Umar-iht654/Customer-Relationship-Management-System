/**
 * Reminders: the Reminders page, the sidebar badge, the customer profile panel and the
 * command palette, against a stateful mock API whose views and counts work like the real
 * ones. `Date` is frozen at 12:00 on Tuesday 10 March 2026 (GMT, so London = UTC), the test
 * user's time zone, so due labels and grouping are predictable.
 */
import { screen, waitFor, within } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type {
  CreateReminderRequest,
  Customer,
  Reminder,
  UpdateReminderRequest,
} from '../../api/types.ts';
import { customer, customerPage } from '../../test/fixtures.ts';
import { renderApp } from '../../test/render.tsx';
import { apiUrl, server, signedIn } from '../../test/server.ts';

const NOW = new Date('2026-03-10T12:00:00.000Z');
const END_OF_TODAY = '2026-03-11T00:00:00.000Z';
/** The local time as this environment's locale writes it (12- or 24-hour). */
const t = (iso: string) =>
  new Intl.DateTimeFormat(undefined, { timeStyle: 'short', timeZone: 'Europe/London' }).format(
    new Date(iso),
  );

const GRACE = customer({
  id: '00000000-0000-4000-8000-0000000000c1',
  firstName: 'Grace',
  lastName: 'Hopper',
  company: 'Navy Labs',
});
const ALAN = customer({
  id: '00000000-0000-4000-8000-0000000000c2',
  firstName: 'Alan',
  lastName: 'Turing',
  company: null,
});

let nextId = 0;
function reminder(owner: Customer, overrides: Partial<Reminder> = {}): Reminder {
  nextId += 1;
  return {
    id: `00000000-0000-4000-b000-${String(nextId).padStart(12, '0')}`,
    customerId: owner.id,
    title: 'Follow up',
    dueDate: '2026-03-12T09:00:00.000Z',
    completed: false,
    createdAt: '2026-03-01T09:00:00.000Z',
    updatedAt: '2026-03-01T09:00:00.000Z',
    customer: {
      id: owner.id,
      firstName: owner.firstName,
      lastName: owner.lastName,
      company: owner.company,
    },
    ...overrides,
  };
}

interface Store {
  reminders: Reminder[];
  requests: { method: string; path: string; body?: unknown }[];
}

/** The API's views, relative to the frozen clock. */
function inView(r: Reminder, view: string): boolean {
  const now = NOW.toISOString();
  switch (view) {
    case 'overdue':
      return !r.completed && r.dueDate < now;
    case 'today':
      return !r.completed && r.dueDate >= now && r.dueDate < END_OF_TODAY;
    case 'upcoming':
      return !r.completed && r.dueDate >= END_OF_TODAY;
    case 'completed':
      return r.completed;
    case 'all':
      return true;
    default:
      return !r.completed;
  }
}

function serve(initial: Reminder[]): Store {
  const store: Store = { reminders: [...initial], requests: [] };
  const customers = [GRACE, ALAN];
  server.use(
    signedIn,
    http.get(apiUrl('/customers'), ({ request }) => {
      const q = new URL(request.url).searchParams.get('q')?.toLowerCase();
      return HttpResponse.json(
        customerPage(
          customers.filter(
            (c) =>
              !q || `${c.firstName} ${c.lastName} ${c.company ?? ''}`.toLowerCase().includes(q),
          ),
        ),
      );
    }),
    http.get(apiUrl('/customers/:id'), ({ params }) =>
      HttpResponse.json({ data: customers.find((c) => c.id === params.id) }),
    ),
    http.get(apiUrl('/customers/:id/contact-history'), () =>
      HttpResponse.json({ data: [], meta: { limit: 20, hasMore: false, nextCursor: null } }),
    ),
    http.get(apiUrl('/reminders'), ({ request }) => {
      const query = new URL(request.url).searchParams;
      const view = query.get('view') ?? 'open';
      const customerId = query.get('customerId');
      const list = store.reminders
        .filter((r) => inView(r, view) && (!customerId || r.customerId === customerId))
        .sort((a, b) => a.dueDate.localeCompare(b.dueDate));
      if (view === 'completed') list.reverse();
      return HttpResponse.json({
        data: list,
        meta: { limit: 25, hasMore: false, nextCursor: null },
      });
    }),
    http.get(apiUrl('/reminders/counts'), ({ request }) => {
      const customerId = new URL(request.url).searchParams.get('customerId');
      const mine = store.reminders.filter((r) => !customerId || r.customerId === customerId);
      const count = (view: string) => mine.filter((r) => inView(r, view)).length;
      return HttpResponse.json({
        data: {
          overdue: count('overdue'),
          today: count('today'),
          upcoming: count('upcoming'),
          open: count('open'),
          completed: count('completed'),
        },
      });
    }),
    http.post(apiUrl('/customers/:id/reminders'), async ({ request, params }) => {
      const body = (await request.json()) as CreateReminderRequest;
      store.requests.push({
        method: 'POST',
        path: `/customers/${String(params.id)}/reminders`,
        body,
      });
      const owner = customers.find((c) => c.id === params.id)!;
      const created = reminder(owner, { title: body.title, dueDate: body.dueDate });
      store.reminders.push(created);
      return HttpResponse.json({ data: created }, { status: 201 });
    }),
    http.patch(apiUrl('/reminders/:id'), async ({ request, params }) => {
      const body = (await request.json()) as UpdateReminderRequest;
      store.requests.push({ method: 'PATCH', path: `/reminders/${String(params.id)}`, body });
      const found = store.reminders.find((r) => r.id === params.id)!;
      Object.assign(found, body);
      return HttpResponse.json({ data: found });
    }),
    http.delete(apiUrl('/reminders/:id'), ({ params }) => {
      store.requests.push({ method: 'DELETE', path: `/reminders/${String(params.id)}` });
      store.reminders = store.reminders.filter((r) => r.id !== params.id);
      return new HttpResponse(null, { status: 204 });
    }),
  );
  return store;
}

/** One reminder in each bucket, for two customers. */
const seeded = () => [
  reminder(GRACE, { title: 'Chase the invoice', dueDate: '2026-03-09T10:00:00.000Z' }),
  reminder(ALAN, { title: 'Send the proposal', dueDate: '2026-03-10T15:00:00.000Z' }),
  reminder(GRACE, { title: 'Book a demo', dueDate: '2026-03-11T09:00:00.000Z' }),
  reminder(ALAN, {
    title: 'Thank-you email',
    dueDate: '2026-03-02T09:00:00.000Z',
    completed: true,
  }),
];

const row = async (title: string) =>
  (await screen.findByText(title, { selector: 'p' })).closest('li')!;
const notifications = () => screen.getByRole('region', { name: 'Notifications' });
const dialog = () => screen.getByRole('dialog');

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'], now: NOW });
});
afterEach(() => {
  vi.useRealTimers();
});

describe('the Reminders page', () => {
  it('groups open reminders by when they are due, with who for and when', async () => {
    serve(seeded());
    renderApp('/reminders');

    const overdue = await screen.findByRole('region', { name: 'Overdue' });
    expect(within(overdue).getByText('Chase the invoice')).toBeInTheDocument();
    expect(
      within(overdue).getAllByText(`Yesterday, ${t('2026-03-09T10:00:00.000Z')}`)[0],
    ).toBeInTheDocument();
    expect(within(overdue).getByRole('link', { name: 'Grace Hopper' })).toBeInTheDocument();

    const today = screen.getByRole('region', { name: 'Due today' });
    expect(within(today).getByText('Send the proposal')).toBeInTheDocument();
    expect(
      within(today).getAllByText(`Today, ${t('2026-03-10T15:00:00.000Z')}`)[0],
    ).toBeInTheDocument();

    const upcoming = screen.getByRole('region', { name: 'Upcoming' });
    expect(within(upcoming).getByText('Book a demo')).toBeInTheDocument();
    expect(
      within(upcoming).getAllByText(`Tomorrow, ${t('2026-03-11T09:00:00.000Z')}`)[0],
    ).toBeInTheDocument();

    expect(screen.queryByText('Thank-you email')).not.toBeInTheDocument();
    expect(await screen.findByText('1 overdue · 1 due today · 1 upcoming')).toBeInTheDocument();
  });

  it('switches views with tabs that show their counts, keeping the view in the URL', async () => {
    serve(seeded());
    const { user, router } = renderApp('/reminders');
    const tabs = await screen.findByRole('group', { name: 'Show' });
    await within(tabs).findByRole('button', { name: 'Completed 1' });

    expect(within(tabs).getByRole('button', { name: 'All open 3' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await user.click(within(tabs).getByRole('button', { name: 'Completed 1' }));

    expect(await screen.findByText('Thank-you email')).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByText('Book a demo')).not.toBeInTheDocument());
    expect(router.state.location.search).toBe('?view=completed');
  });

  it('shows an encouraging empty state when nothing is overdue', async () => {
    serve([reminder(GRACE, { title: 'Later', dueDate: '2026-03-20T09:00:00.000Z' })]);
    renderApp('/reminders?view=overdue');
    expect(await screen.findByText('Nothing overdue')).toBeInTheDocument();
  });

  it('completes a reminder, with an Undo', async () => {
    const store = serve(seeded());
    const { user } = renderApp('/reminders');
    const item = await row('Chase the invoice');

    await user.click(within(item).getByRole('checkbox', { name: 'Complete: Chase the invoice' }));

    await waitFor(() => expect(notifications()).toHaveTextContent('Reminder completed'));
    expect(store.requests).toContainEqual({
      method: 'PATCH',
      path: `/reminders/${store.reminders[0]!.id}`,
      body: { completed: true },
    });
    // (Scoped to the page: the notification names the reminder too.)
    const page = screen.getByRole('main');
    await waitFor(() =>
      expect(within(page).queryByText('Chase the invoice')).not.toBeInTheDocument(),
    );

    await user.click(within(notifications()).getByRole('button', { name: 'Undo' }));
    expect(await within(page).findByText('Chase the invoice')).toBeInTheDocument();
    expect(store.requests.at(-1)).toMatchObject({ body: { completed: false } });
  });

  it('reopens a completed reminder', async () => {
    const store = serve(seeded());
    const { user } = renderApp('/reminders?view=completed');
    const item = await row('Thank-you email');
    const box = within(item).getByRole('checkbox', { name: 'Reopen: Thank-you email' });
    expect(box).toHaveAttribute('aria-checked', 'true');

    await user.click(box);

    await waitFor(() => expect(notifications()).toHaveTextContent('Reminder reopened'));
    expect(store.requests.at(-1)).toMatchObject({ body: { completed: false } });
  });

  it('adds a reminder for a customer found by searching, due at a quick pick', async () => {
    const store = serve([]);
    const { user } = renderApp('/reminders');
    await screen.findByText('No follow-ups to do');

    await user.click(screen.getAllByRole('button', { name: 'Add reminder' })[0]!);
    await user.click(within(dialog()).getByRole('button', { name: 'Add reminder' }));
    // Nothing chosen yet: both required fields flagged.
    expect(within(dialog()).getByText('Choose a customer')).toBeInTheDocument();
    expect(within(dialog()).getByText('Enter what to follow up on')).toBeInTheDocument();

    await user.type(within(dialog()).getByRole('combobox', { name: /Customer/ }), 'alan');
    await user.click(await within(dialog()).findByRole('option', { name: /Alan Turing/ }));
    expect(within(dialog()).getByText('Alan Turing')).toBeInTheDocument();
    await user.type(
      within(dialog()).getByRole('textbox', { name: /Follow up on/ }),
      'Call about pricing',
    );
    await user.click(within(dialog()).getByRole('button', { name: 'Next Monday' }));
    await user.click(within(dialog()).getByRole('button', { name: 'Add reminder' }));

    await waitFor(() => expect(notifications()).toHaveTextContent('Reminder added'));
    expect(store.requests).toEqual([
      {
        method: 'POST',
        path: `/customers/${ALAN.id}/reminders`,
        // Next Monday from Tuesday 10 March is the 16th; 9am London (GMT) is 09:00 UTC.
        body: { title: 'Call about pricing', dueDate: '2026-03-16T09:00:00.000Z' },
      },
    ]);
    expect(await screen.findByText('Call about pricing')).toBeInTheDocument();
  });

  it('keeps the customer picker usable from the keyboard', async () => {
    const store = serve([]);
    const { user } = renderApp('/reminders');
    await screen.findByText('No follow-ups to do');
    await user.click(screen.getAllByRole('button', { name: 'Add reminder' })[0]!);
    const picker = within(dialog()).getByRole('combobox', { name: /Customer/ });

    picker.focus();
    await user.keyboard('{Escape}{Enter}'); // close the list, then Enter: opens it, no submit
    expect(within(dialog()).queryByText('Enter what to follow up on')).not.toBeInTheDocument();
    expect(store.requests).toEqual([]);

    await user.click(await within(dialog()).findByRole('option', { name: /Grace Hopper/ }));
    const change = within(dialog()).getByRole('button', { name: /^Change customer/ });
    expect(change).toHaveFocus();
    await user.keyboard('{Enter}');
    expect(within(dialog()).getByRole('combobox', { name: /Customer/ })).toHaveFocus();
  });

  it('edits only what changed', async () => {
    const store = serve(seeded());
    const { user } = renderApp('/reminders');
    const item = await row('Book a demo');

    await user.click(within(item).getByRole('button', { name: 'Edit reminder: Book a demo' }));
    expect(within(dialog()).getByText('A follow-up with Grace Hopper.')).toBeInTheDocument();
    const title = within(dialog()).getByRole('textbox', { name: /Follow up on/ });
    await user.clear(title);
    await user.type(title, 'Book an onsite demo');
    await user.click(within(dialog()).getByRole('button', { name: 'Save changes' }));

    await waitFor(() => expect(notifications()).toHaveTextContent('Reminder updated'));
    expect(store.requests.at(-1)).toEqual({
      method: 'PATCH',
      path: `/reminders/${store.reminders[2]!.id}`,
      body: { title: 'Book an onsite demo' },
    });
    expect(await screen.findByText('Book an onsite demo')).toBeInTheDocument();
  });

  it('deletes a reminder after confirming', async () => {
    const store = serve(seeded());
    const { user } = renderApp('/reminders');
    const item = await row('Book a demo');

    await user.click(within(item).getByRole('button', { name: 'Delete reminder: Book a demo' }));
    const confirm = screen.getByRole('alertdialog', { name: 'Delete this reminder?' });
    expect(confirm).toHaveTextContent('mark it complete instead');
    await user.click(within(confirm).getByRole('button', { name: 'Delete' }));

    await waitFor(() => expect(notifications()).toHaveTextContent('Reminder deleted'));
    expect(store.requests.at(-1)).toMatchObject({ method: 'DELETE' });
    await waitFor(() => expect(screen.queryByText('Book a demo')).not.toBeInTheDocument());
  });
});

describe('navigation', () => {
  it('badges Reminders in the sidebar with how many are due (overdue + today)', async () => {
    serve(seeded());
    renderApp('/dashboard');
    const nav = (await screen.findAllByRole('navigation', { name: 'Main' }))[0]!;
    expect(await within(nav).findByRole('link', { name: 'Reminders, 2 due' })).toHaveAttribute(
      'href',
      '/reminders',
    );
  });

  it('adds a reminder from the command palette', async () => {
    serve([]);
    const { user } = renderApp('/dashboard');
    await screen.findByRole('heading', { name: 'Dashboard' });

    await user.keyboard('{Control>}k{/Control}');
    await user.type(screen.getByRole('combobox', { name: /Search customers, pages/ }), 'remind');
    await user.click(screen.getByRole('option', { name: /Add reminder/ }));

    const form = await screen.findByRole('dialog', { name: 'Add reminder' });
    expect(within(form).getByRole('combobox', { name: /Customer/ })).toBeInTheDocument();
  });
});

describe("a customer's profile", () => {
  it("lists the customer's open reminders, and their completed ones on request", async () => {
    serve(seeded());
    const { user } = renderApp(`/customers/${GRACE.id}`);
    await screen.findByRole('heading', { name: 'Grace Hopper', level: 1 });

    const panel = await screen.findByRole('region', { name: /^Reminders/ });
    expect(await within(panel).findByText('Chase the invoice')).toBeInTheDocument();
    expect(within(panel).getByText('Book a demo')).toBeInTheDocument();
    expect(within(panel).queryByText('Send the proposal')).not.toBeInTheDocument(); // Alan's
    expect(within(panel).queryByRole('button', { name: /^Completed/ })).not.toBeInTheDocument();
    await user.click(within(panel).getByRole('checkbox', { name: 'Complete: Book a demo' }));

    const toggle = await within(panel).findByRole('button', { name: 'Completed (1)' });
    await user.click(toggle);
    expect(toggle).toHaveAttribute('aria-expanded', 'true');
    expect(await within(panel).findByText('Book a demo')).toBeInTheDocument();
  });

  it('adds a reminder for this customer, without asking who for', async () => {
    const store = serve([]);
    const { user } = renderApp(`/customers/${GRACE.id}`);
    const panel = await screen.findByRole('region', { name: /^Reminders/ });
    expect(
      await within(panel).findByText('No follow-ups planned with Grace Hopper.'),
    ).toBeInTheDocument();

    await user.click(within(panel).getByRole('button', { name: 'Add reminder' }));
    const form = screen.getByRole('dialog', { name: 'Add reminder' });
    expect(within(form).queryByRole('combobox', { name: /Customer/ })).not.toBeInTheDocument();
    expect(within(form).getByRole('textbox', { name: /Follow up on/ })).toHaveFocus();
    await user.keyboard('Send samples');
    await user.click(within(form).getByRole('button', { name: 'Add reminder' }));

    await waitFor(() => expect(store.requests).toHaveLength(1));
    expect(store.requests[0]).toEqual({
      method: 'POST',
      path: `/customers/${GRACE.id}/reminders`,
      body: { title: 'Send samples', dueDate: '2026-03-11T09:00:00.000Z' }, // tomorrow 9am
    });
    expect(await within(panel).findByText('Send samples')).toBeInTheDocument();
  });
});
