/**
 * Adding, editing, re-staging, trashing and restoring customers, against a stateful mock
 * of the customer API: changes land in an in-memory store, and the lists and dashboard
 * statistics are computed from it, so the tests can see whether every view refreshes.
 */
import { screen, waitFor, within } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { beforeEach, describe, expect, it } from 'vitest';
import type { CreateCustomerRequest, Customer, UpdateCustomerRequest } from '../../api/types.ts';
import { customer, customerPage, customerStats } from '../../test/fixtures.ts';
import { renderApp } from '../../test/render.tsx';
import { apiError, apiUrl, server, signedIn } from '../../test/server.ts';

interface Store {
  customers: Customer[];
  requests: { method: string; path: string; body?: unknown }[];
}

/** Serves /customers (list, create, update, delete, restore) and dashboard totals from a store. */
function serveCustomers(initial: Customer[]): Store {
  const store: Store = { customers: [...initial], requests: [] };
  const active = () => store.customers.filter((c) => !c.deletedAt);
  const duplicates = (email: string | null | undefined, excludeId?: string) => {
    const others = active().filter((c) => email && c.email === email && c.id !== excludeId);
    return others.length
      ? [
          {
            code: 'DUPLICATE_EMAIL' as const,
            message: `${email} is already used by another customer: ${others.map((c) => `${c.firstName} ${c.lastName}`).join(', ')}`,
            details: {
              email: email!,
              customers: others.map(({ id, firstName, lastName }) => ({ id, firstName, lastName })),
            },
          },
        ]
      : [];
  };
  const record = (method: string, path: string, body?: unknown) =>
    store.requests.push({ method, path, body });

  server.use(
    signedIn,
    http.get(apiUrl('/customers'), ({ request }) => {
      const query = new URL(request.url).searchParams;
      const deleted = query.get('deleted') === 'true';
      let list = store.customers.filter((c) => !!c.deletedAt === deleted);
      if (query.get('email')) list = list.filter((c) => c.email === query.get('email'));
      if (query.get('status')) list = list.filter((c) => c.status === query.get('status'));
      return HttpResponse.json(customerPage(list));
    }),
    http.post(apiUrl('/customers'), async ({ request }) => {
      const body = (await request.json()) as CreateCustomerRequest;
      record('POST', '/customers', body);
      const created = customer({
        email: null,
        phone: null,
        company: null,
        status: 'NEW_LEAD',
        source: 'OTHER',
        ...body,
        createdAt: '2026-02-01T10:00:00.000Z',
      });
      const warnings = duplicates(created.email);
      store.customers.unshift(created);
      return HttpResponse.json({ data: created, warnings }, { status: 201 });
    }),
    http.patch(apiUrl('/customers/:id'), async ({ request, params }) => {
      const body = (await request.json()) as UpdateCustomerRequest;
      record('PATCH', `/customers/${String(params.id)}`, body);
      const target = active().find((c) => c.id === params.id);
      if (!target) return apiError(404, 'NOT_FOUND', 'Customer not found');
      Object.assign(target, body);
      return HttpResponse.json({
        data: target,
        warnings: body.email ? duplicates(target.email, target.id) : [],
      });
    }),
    http.delete(apiUrl('/customers/:id'), ({ params }) => {
      record('DELETE', `/customers/${String(params.id)}`);
      const target = active().find((c) => c.id === params.id);
      if (!target) return apiError(404, 'NOT_FOUND', 'Customer not found');
      target.deletedAt = '2026-02-02T10:00:00.000Z';
      return new HttpResponse(null, { status: 204 });
    }),
    http.post(apiUrl('/customers/:id/restore'), ({ params }) => {
      record('POST', `/customers/${String(params.id)}/restore`);
      const target = store.customers.find((c) => c.id === params.id && c.deletedAt);
      if (!target) return apiError(404, 'NOT_FOUND', 'Customer not found');
      target.deletedAt = null;
      return HttpResponse.json({ data: target, warnings: duplicates(target.email, target.id) });
    }),
    http.get(apiUrl('/dashboard/customers'), () => {
      const list = active();
      const won = list.filter((c) => c.status === 'WON').length;
      const lost = list.filter((c) => c.status === 'LOST').length;
      return HttpResponse.json({
        data: customerStats({
          totals: {
            customers: list.length,
            openPipeline: list.length - won - lost,
            won,
            lost,
            winRate: won + lost ? won / (won + lost) : null,
          },
        }),
      });
    }),
  );
  return store;
}

const grace = () =>
  customer({
    id: '00000000-0000-4000-8000-00000000000a',
    firstName: 'Grace',
    lastName: 'Hopper',
    email: 'grace@navy.mil',
    phone: '+1 555 0100',
    company: 'Navy Labs',
    status: 'INTERESTED',
    source: 'REFERRAL',
  });
const alan = () =>
  customer({
    id: '00000000-0000-4000-8000-00000000000b',
    firstName: 'Alan',
    lastName: 'Turing',
    email: 'alan@bletchley.uk',
    phone: null,
    company: null,
    status: 'NEW_LEAD',
    source: 'WEBSITE',
  });

const table = () => screen.findByRole('table');
const row = async (name: string) => (await within(await table()).findByText(name)).closest('tr')!;
const dialog = () => screen.getByRole('dialog');
const notifications = () => screen.getByRole('region', { name: 'Notifications' });

let store: Store;
beforeEach(() => {
  store = serveCustomers([grace(), alan()]);
});

describe('adding a customer', () => {
  it('validates before sending anything, and focuses the first problem', async () => {
    const { user } = renderApp('/customers');
    await table();

    await user.click(screen.getByRole('button', { name: 'Add customer' }));
    await user.type(within(dialog()).getByLabelText('Email', { exact: false }), 'not-an-email');
    await user.click(within(dialog()).getByRole('button', { name: 'Add customer' }));

    const firstName = within(dialog()).getByRole('textbox', { name: /First name/ });
    expect(firstName).toHaveAccessibleDescription('Enter a first name');
    expect(firstName).toHaveAttribute('aria-invalid', 'true');
    expect(firstName).toHaveFocus();
    expect(within(dialog()).getByText('Enter a last name')).toBeInTheDocument();
    expect(within(dialog()).getByText(/Enter a valid email address/)).toBeInTheDocument();
    expect(store.requests).toEqual([]);

    // Errors clear as they're fixed.
    await user.type(firstName, 'Ada');
    expect(firstName).not.toHaveAttribute('aria-invalid');
  });

  it("doesn't flag fields you only tab past, but checks one you've edited when you leave it", async () => {
    const { user } = renderApp('/customers');
    await table();
    await user.click(screen.getByRole('button', { name: 'Add customer' }));
    const form = dialog();

    await user.tab(); // first name -> last name -> email, all untouched
    await user.tab();
    expect(within(form).queryByText(/Enter a/)).not.toBeInTheDocument();

    await user.type(within(form).getByRole('textbox', { name: /Email/ }), 'ada@');
    await user.tab();
    expect(within(form).getByRole('textbox', { name: /Email/ })).toHaveAccessibleDescription(
      'Enter a valid email address, like name@example.com',
    );
    expect(within(form).queryByText('Enter a first name')).not.toBeInTheDocument();
  });

  it('saves a valid customer, closes the form and shows them in the list', async () => {
    const { user } = renderApp('/customers');
    await table();

    await user.click(screen.getByRole('button', { name: 'Add customer' }));
    const form = dialog();
    expect(within(form).getByRole('textbox', { name: /First name/ })).toHaveFocus();
    await user.type(within(form).getByRole('textbox', { name: /First name/ }), ' Ada ');
    await user.type(within(form).getByRole('textbox', { name: /Last name/ }), 'Lovelace');
    await user.type(within(form).getByRole('textbox', { name: /Email/ }), 'Ada@Engines.co.uk');
    await user.type(within(form).getByRole('textbox', { name: /Company/ }), 'Analytical Engines');
    await user.selectOptions(within(form).getByRole('combobox', { name: /Stage/ }), 'CONTACTED');
    await user.selectOptions(within(form).getByRole('combobox', { name: /Source/ }), 'REFERRAL');
    await user.click(within(form).getByRole('button', { name: 'Add customer' }));

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(store.requests).toEqual([
      {
        method: 'POST',
        path: '/customers',
        body: {
          firstName: 'Ada',
          lastName: 'Lovelace',
          email: 'ada@engines.co.uk',
          company: 'Analytical Engines',
          status: 'CONTACTED',
          source: 'REFERRAL',
        },
      },
    ]);
    expect(await row('Ada Lovelace')).toHaveTextContent('Analytical Engines');
    expect(notifications()).toHaveTextContent('Ada Lovelace added');
  });

  it('warns while typing an email another customer uses, and still lets you save', async () => {
    const { user } = renderApp('/customers');
    await table();

    await user.click(screen.getByRole('button', { name: 'Add customer' }));
    const form = dialog();
    await user.type(within(form).getByRole('textbox', { name: /First name/ }), 'Grace');
    await user.type(within(form).getByRole('textbox', { name: /Last name/ }), 'Murray');
    const email = within(form).getByRole('textbox', { name: /Email/ });
    await user.type(email, 'GRACE@navy.mil');

    const notice = await within(form).findByText(/Already used by Grace Hopper/);
    expect(email).toHaveAccessibleDescription(
      expect.stringContaining('Already used by Grace Hopper'),
    );
    expect(notice).toBeInTheDocument();

    await user.click(within(form).getByRole('button', { name: 'Add customer' }));
    await waitFor(() => expect(notifications()).toHaveTextContent('Duplicate email'));
    expect(notifications()).toHaveTextContent(
      'grace@navy.mil is already used by another customer: Grace Hopper',
    );
    expect(store.customers).toHaveLength(3);
  });

  it("shows the API's validation errors on the right field", async () => {
    server.use(
      http.post(apiUrl('/customers'), () =>
        HttpResponse.json(
          {
            error: {
              code: 'VALIDATION_ERROR',
              message: 'Invalid request',
              details: [{ path: 'email', message: 'must be a valid email address' }],
              requestId: 'r1',
            },
          },
          { status: 400 },
        ),
      ),
    );
    const { user } = renderApp('/customers');
    await table();

    await user.click(screen.getByRole('button', { name: 'Add customer' }));
    const form = dialog();
    await user.type(within(form).getByRole('textbox', { name: /First name/ }), 'Ada');
    await user.type(within(form).getByRole('textbox', { name: /Last name/ }), 'Lovelace');
    await user.type(within(form).getByRole('textbox', { name: /Email/ }), 'ada@exämple.com');
    await user.click(within(form).getByRole('button', { name: 'Add customer' }));

    const email = within(form).getByRole('textbox', { name: /Email/ });
    await waitFor(() => expect(email).toHaveAccessibleDescription('Must be a valid email address'));
    expect(email).toHaveFocus();
    expect(dialog()).toBeInTheDocument(); // still open, nothing lost
  });

  it("keeps the API's field error until that field is changed", async () => {
    server.use(
      http.post(apiUrl('/customers'), () =>
        HttpResponse.json(
          {
            error: {
              code: 'VALIDATION_ERROR',
              message: 'Invalid request',
              details: [{ path: 'email', message: 'must be a valid email address' }],
              requestId: 'r1',
            },
          },
          { status: 400 },
        ),
      ),
    );
    const { user } = renderApp('/customers');
    await table();
    await user.click(screen.getByRole('button', { name: 'Add customer' }));
    const form = dialog();
    await user.type(within(form).getByRole('textbox', { name: /First name/ }), 'Ada');
    await user.type(within(form).getByRole('textbox', { name: /Last name/ }), 'Lovelace');
    const email = within(form).getByRole('textbox', { name: /Email/ });
    await user.type(email, 'ada@exämple.com');
    await user.click(within(form).getByRole('button', { name: 'Add customer' }));
    await waitFor(() => expect(email).toHaveFocus());

    await user.tab(); // leave it unchanged: the server's verdict still stands
    expect(email).toHaveAccessibleDescription('Must be a valid email address');

    await user.type(email, 'x'); // changing it clears the server's error
    expect(email).not.toHaveAttribute('aria-invalid');
  });

  it('closes with Escape without saving, and returns focus to the button', async () => {
    const { user } = renderApp('/customers');
    await table();
    const addButton = screen.getByRole('button', { name: 'Add customer' });

    await user.click(addButton);
    await user.type(within(dialog()).getByRole('textbox', { name: /First name/ }), 'Ada');
    await user.keyboard('{Escape}');

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(addButton).toHaveFocus();
    expect(store.requests).toEqual([]);
  });
});

describe('editing a customer', () => {
  it('starts from their details and sends only what changed', async () => {
    const { user } = renderApp('/customers');
    await user.click(
      within(await row('Grace Hopper')).getByRole('button', { name: 'Edit Grace Hopper' }),
    );

    const form = dialog();
    expect(within(form).getByRole('heading', { name: 'Edit customer' })).toBeInTheDocument();
    const company = within(form).getByRole('textbox', { name: /Company/ });
    expect(company).toHaveValue('Navy Labs');
    await user.clear(company);
    await user.type(company, 'Harvard');
    await user.clear(within(form).getByRole('textbox', { name: /Phone/ }));
    await user.click(within(form).getByRole('button', { name: 'Save changes' }));

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(store.requests).toEqual([
      {
        method: 'PATCH',
        path: `/customers/${grace().id}`,
        body: { company: 'Harvard', phone: null },
      },
    ]);
    expect(await row('Grace Hopper')).toHaveTextContent('Harvard');
    expect(notifications()).toHaveTextContent('Grace Hopper updated');
  });

  it("doesn't call the API when nothing changed", async () => {
    const { user } = renderApp('/customers');
    await user.click(
      within(await row('Alan Turing')).getByRole('button', { name: 'Edit Alan Turing' }),
    );
    await user.click(within(dialog()).getByRole('button', { name: 'Save changes' }));

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(store.requests).toEqual([]);
  });

  it("doesn't warn about the customer's own, unchanged email", async () => {
    const { user } = renderApp('/customers');
    await user.click(
      within(await row('Grace Hopper')).getByRole('button', { name: 'Edit Grace Hopper' }),
    );

    // Give the (debounced) duplicate check time to run, then check nothing appeared.
    await new Promise((resolve) => setTimeout(resolve, 600));
    expect(within(dialog()).queryByText(/Already used by/)).not.toBeInTheDocument();
  });
});

describe('changing the stage', () => {
  it('updates the stage in place', async () => {
    const { user } = renderApp('/customers');
    const stage = within(await row('Alan Turing')).getByRole('combobox', {
      name: 'Stage for Alan Turing',
    });

    await user.selectOptions(stage, 'WON');

    expect(stage).toHaveValue('WON'); // straight away, before the API answers
    await waitFor(() => expect(notifications()).toHaveTextContent('Alan Turing moved to Won'));
    expect(store.requests).toEqual([
      { method: 'PATCH', path: `/customers/${alan().id}`, body: { status: 'WON' } },
    ]);
  });

  it('puts the stage back and explains when the change fails', async () => {
    server.use(
      http.patch(apiUrl('/customers/:id'), () =>
        apiError(409, 'CONFLICT', 'Customer was changed elsewhere'),
      ),
    );
    const { user } = renderApp('/customers');
    const stage = within(await row('Alan Turing')).getByRole('combobox', {
      name: 'Stage for Alan Turing',
    });

    await user.selectOptions(stage, 'LOST');

    await waitFor(() =>
      expect(notifications()).toHaveTextContent("Couldn't change Alan Turing's stage"),
    );
    expect(notifications()).toHaveTextContent('Customer was changed elsewhere');
    await waitFor(() => expect(stage).toHaveValue('NEW_LEAD'));
  });
});

describe('the trash', () => {
  it('asks for confirmation before moving a customer to the trash', async () => {
    const { user } = renderApp('/customers');
    await user.click(
      within(await row('Grace Hopper')).getByRole('button', {
        name: 'Move Grace Hopper to the trash',
      }),
    );

    const confirm = screen.getByRole('alertdialog', { name: 'Move Grace Hopper to the trash?' });
    expect(confirm).toHaveAccessibleDescription(/you can restore them from the trash/);
    expect(within(confirm).getByRole('button', { name: 'Cancel' })).toHaveFocus();

    await user.click(within(confirm).getByRole('button', { name: 'Cancel' }));
    expect(store.requests).toEqual([]);
    expect(await row('Grace Hopper')).toBeInTheDocument();
  });

  it('moves a customer to the trash, with an Undo', async () => {
    const { user } = renderApp('/customers');
    await user.click(
      within(await row('Grace Hopper')).getByRole('button', {
        name: 'Move Grace Hopper to the trash',
      }),
    );
    await user.click(
      within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Move to trash' }),
    );

    await waitFor(() =>
      expect(within(screen.getByRole('table')).queryByText('Grace Hopper')).not.toBeInTheDocument(),
    );
    expect(store.requests).toEqual([{ method: 'DELETE', path: `/customers/${grace().id}` }]);
    expect(notifications()).toHaveTextContent('Grace Hopper moved to the trash');

    // Undo restores them (the confirmation dialog is long gone by now).
    await user.click(within(notifications()).getByRole('button', { name: 'Undo' }));
    expect(await row('Grace Hopper')).toBeInTheDocument();
    expect(store.requests.at(-1)).toEqual({
      method: 'POST',
      path: `/customers/${grace().id}/restore`,
    });
    await waitFor(() => expect(notifications()).toHaveTextContent('Grace Hopper restored'));
  });

  it('lists deleted customers and restores them', async () => {
    store.customers[0]!.deletedAt = '2026-01-20T10:00:00.000Z';
    const { user, router } = renderApp('/customers');
    expect(within(await table()).queryByText('Grace Hopper')).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Trash' }));

    expect(router.state.location.search).toBe('?view=trash');
    const trashed = await row('Grace Hopper');
    expect(within(trashed).queryByRole('combobox')).not.toBeInTheDocument(); // read-only there
    expect(screen.queryByRole('button', { name: 'Add customer' })).not.toBeInTheDocument();
    expect(screen.getByText('1 in the trash')).toBeInTheDocument();

    await user.click(within(trashed).getByRole('button', { name: 'Restore Grace Hopper' }));

    expect(await screen.findByText('The trash is empty')).toBeInTheDocument();
    await waitFor(() => expect(notifications()).toHaveTextContent('Grace Hopper restored'));
    await user.click(screen.getByRole('button', { name: 'Customers' }));
    expect(await row('Grace Hopper')).toBeInTheDocument();
  });

  it('warns when a restored customer shares an email with an active one', async () => {
    store.customers[0]!.deletedAt = '2026-01-20T10:00:00.000Z';
    store.customers[1]!.email = 'grace@navy.mil'; // Alan took Grace's email meanwhile
    const { user } = renderApp('/customers?view=trash');

    await user.click(
      within(await row('Grace Hopper')).getByRole('button', { name: 'Restore Grace Hopper' }),
    );

    await waitFor(() => expect(notifications()).toHaveTextContent('Duplicate email'));
    expect(notifications()).toHaveTextContent(
      'grace@navy.mil is already used by another customer: Alan Turing',
    );
  });
});

describe('keeping every view up to date', () => {
  // A long journey across two pages, so it gets more than the default 5s.
  it('refreshes the dashboard totals after customers change', { timeout: 20_000 }, async () => {
    const { user } = renderApp('/dashboard');
    const totalTile = async () =>
      (await screen.findByRole('heading', { name: 'Total customers', level: 3 })).closest(
        'section',
      )!;
    await waitFor(async () => expect(await totalTile()).toHaveTextContent('2'));

    // Add one, trash another.
    await user.click(screen.getAllByRole('link', { name: 'Customers' })[0]!);
    await user.click(await screen.findByRole('button', { name: 'Add customer' }));
    await user.type(within(dialog()).getByRole('textbox', { name: /First name/ }), 'Ada');
    await user.type(within(dialog()).getByRole('textbox', { name: /Last name/ }), 'Lovelace');
    await user.click(within(dialog()).getByRole('button', { name: 'Add customer' }));
    await row('Ada Lovelace');
    await user.click(
      within(await row('Alan Turing')).getByRole('button', { name: /Move Alan Turing/ }),
    );
    await user.click(
      within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Move to trash' }),
    );
    await waitFor(() =>
      expect(within(screen.getByRole('table')).queryByText('Alan Turing')).not.toBeInTheDocument(),
    );
    // Win one.
    await user.selectOptions(
      within(await row('Grace Hopper')).getByRole('combobox', { name: 'Stage for Grace Hopper' }),
      'WON',
    );
    await waitFor(() => expect(notifications()).toHaveTextContent('Grace Hopper moved to Won'));

    await user.click(screen.getAllByRole('link', { name: 'Dashboard' })[0]!);
    await waitFor(async () => {
      expect(await totalTile()).toHaveTextContent('2'); // 2 + Ada - Alan
      const winRate = screen
        .getByRole('heading', { name: 'Win rate', level: 3 })
        .closest('section')!;
      expect(winRate).toHaveTextContent('1 won · 0 lost');
    });
  });
});
