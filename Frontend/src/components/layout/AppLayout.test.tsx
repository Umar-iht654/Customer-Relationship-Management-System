import { screen, waitFor, within } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { beforeEach, describe, expect, it } from 'vitest';
import { customer, customerPage, customerStats } from '../../test/fixtures.ts';
import { renderApp } from '../../test/render.tsx';
import { apiUrl, server, signedIn } from '../../test/server.ts';

beforeEach(() => {
  localStorage.clear();
  server.use(signedIn);
});

/** The desktop sidebar (the first "Main" navigation; the drawer adds a second when open). */
const desktopNav = () => screen.getAllByRole('navigation', { name: 'Main' })[0]!;

describe('app shell', () => {
  it('links to every section and marks the current page', async () => {
    renderApp('/customers');

    await screen.findByRole('heading', { name: 'Customers' });
    const nav = desktopNav();
    for (const name of ['Dashboard', 'Customers', 'Settings']) {
      expect(within(nav).getByRole('link', { name })).toBeInTheDocument();
    }
    expect(within(nav).getByRole('link', { name: 'Customers' })).toHaveAttribute(
      'aria-current',
      'page',
    );
  });

  it('navigates between sections', async () => {
    const { user, router } = renderApp('/dashboard');

    await user.click(within(await findNav()).getByRole('link', { name: 'Settings' }));

    expect(await screen.findByRole('heading', { name: 'Settings' })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/settings');
  });

  it('collapses the sidebar, keeping the links named, and remembers the choice', async () => {
    const { user, unmount } = renderApp('/dashboard');

    await user.click(await screen.findByRole('button', { name: 'Collapse sidebar' }));

    expect(screen.getByRole('button', { name: 'Expand sidebar' })).toBeInTheDocument();
    expect(within(desktopNav()).getByRole('link', { name: 'Dashboard' })).toBeInTheDocument();
    expect(localStorage.getItem('crm.sidebar.collapsed')).toBe('true');

    unmount();
    renderApp('/dashboard');
    expect(await screen.findByRole('button', { name: 'Expand sidebar' })).toBeInTheDocument();
  });

  it('opens the mobile menu, and closes it with Escape, returning focus', async () => {
    const { user } = renderApp('/dashboard');
    const menuButton = await screen.findByRole('button', { name: 'Open menu' });

    await user.click(menuButton);
    const drawer = screen.getByRole('dialog', { name: 'Navigation' });
    expect(within(drawer).getByRole('link', { name: 'Customers' })).toBeInTheDocument();
    expect(within(drawer).getByRole('button', { name: 'Close menu' })).toHaveFocus();
    expect(menuButton).toHaveAttribute('aria-expanded', 'true');

    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(menuButton).toHaveFocus();
  });

  it('closes the mobile menu after navigating', async () => {
    const { user, router } = renderApp('/dashboard');

    await user.click(await screen.findByRole('button', { name: 'Open menu' }));
    await user.click(within(screen.getByRole('dialog')).getByRole('link', { name: 'Customers' }));

    await screen.findByRole('heading', { name: 'Customers' });
    expect(router.state.location.pathname).toBe('/customers');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('keeps keyboard focus inside the open mobile menu', async () => {
    const { user } = renderApp('/dashboard');
    await user.click(await screen.findByRole('button', { name: 'Open menu' }));
    const drawer = screen.getByRole('dialog');
    const closeButton = within(drawer).getByRole('button', { name: 'Close menu' });

    // Close is the last focusable element: Tab wraps to the first, Shift+Tab back again.
    await user.tab();
    expect(drawer).toContainElement(document.activeElement as HTMLElement);
    closeButton.focus();
    await user.tab();
    expect(drawer).toContainElement(document.activeElement as HTMLElement);
    expect(closeButton).not.toHaveFocus();
  });
});

describe('pipeline views', () => {
  beforeEach(() => {
    server.use(
      http.get(apiUrl('/dashboard/customers'), () =>
        HttpResponse.json({
          data: customerStats({
            byStatus: [
              { status: 'NEW_LEAD', count: 4, share: 0.8 },
              { status: 'WON', count: 1, share: 0.2 },
            ],
          }),
        }),
      ),
    );
  });

  it('links to each stage with its count, and marks the one being viewed', async () => {
    const { user, router } = renderApp('/customers?status=WON');
    const nav = await findNav();

    const won = await within(nav).findByRole('link', { name: 'Won: 1 customer' });
    expect(won).toHaveAttribute('aria-current', 'page');
    // Only the stage view is current, not the whole customer list.
    expect(within(nav).getByRole('link', { name: 'Customers' })).not.toHaveAttribute(
      'aria-current',
    );
    // A stage without customers counts zero.
    expect(within(nav).getByRole('link', { name: 'Lost: 0 customers' })).toBeInTheDocument();

    await user.click(within(nav).getByRole('link', { name: 'New lead: 4 customers' }));
    await waitFor(() => expect(router.state.location.search).toBe('?status=NEW_LEAD'));
    expect(
      within(desktopNav()).getByRole('link', { name: 'New lead: 4 customers' }),
    ).toHaveAttribute('aria-current', 'page');
    expect(within(desktopNav()).getByRole('link', { name: 'Won: 1 customer' })).not.toHaveAttribute(
      'aria-current',
    );
  });

  it('marks the trash as current when viewing it', async () => {
    renderApp('/customers?view=trash');
    const nav = await findNav();
    expect(within(nav).getByRole('link', { name: 'Trash' })).toHaveAttribute(
      'aria-current',
      'page',
    );
    expect(within(nav).getByRole('link', { name: 'Customers' })).not.toHaveAttribute(
      'aria-current',
    );
  });
});

describe('account menu', () => {
  it('opens from the keyboard, moves with the arrows, and closes on Escape', async () => {
    const { user } = renderApp('/dashboard');
    const trigger = (await screen.findAllByRole('button', { name: 'Account menu' }))[0]!;

    trigger.focus();
    await user.keyboard('{ArrowDown}');
    const menu = screen.getByRole('menu', { name: 'Account' });
    expect(trigger).toHaveAttribute('aria-expanded', 'true');
    expect(within(menu).getByRole('menuitem', { name: 'Settings' })).toHaveFocus();

    await user.keyboard('{ArrowDown}');
    expect(within(menu).getByRole('menuitem', { name: 'Log out' })).toHaveFocus();
    await user.keyboard('{ArrowDown}'); // wraps
    expect(within(menu).getByRole('menuitem', { name: 'Settings' })).toHaveFocus();

    await user.keyboard('{Escape}');
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
    expect(trigger).toHaveFocus();
  });

  it('goes to the settings page', async () => {
    const { user, router } = renderApp('/dashboard');
    await user.click((await screen.findAllByRole('button', { name: 'Account menu' }))[0]!);
    await user.click(screen.getByRole('menuitem', { name: 'Settings' }));

    expect(await screen.findByRole('heading', { name: 'Settings' })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/settings');
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
  });
});

describe('command palette', () => {
  const palette = () => screen.getByRole('dialog', { name: 'Search and commands' });
  const searchBox = () =>
    screen.getByRole('combobox', { name: 'Search customers, pages and commands' });

  it('opens with Ctrl+K, and closes with Escape', async () => {
    const { user } = renderApp('/dashboard');
    await screen.findByRole('heading', { name: 'Dashboard' });

    await user.keyboard('{Control>}k{/Control}');
    expect(palette()).toBeInTheDocument();
    expect(searchBox()).toHaveFocus();

    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('jumps to a page with the keyboard', async () => {
    const { user, router } = renderApp('/dashboard');
    await user.click((await screen.findAllByRole('button', { name: 'Search' }))[0]!);

    await user.type(searchBox(), 'sett');
    const options = within(palette()).getAllByRole('option');
    expect(options[0]).toHaveTextContent('Settings');
    expect(options[0]).toHaveAttribute('aria-selected', 'true');

    await user.keyboard('{Enter}');
    expect(await screen.findByRole('heading', { name: 'Settings' })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/settings');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('finds customers by name and opens their profile', async () => {
    const grace = customer({ firstName: 'Grace', lastName: 'Hopper', company: 'Navy Labs' });
    let searched: string | null = null;
    server.use(
      http.get(apiUrl('/customers'), ({ request }) => {
        searched = new URL(request.url).searchParams.get('q');
        return HttpResponse.json(customerPage(searched ? [grace] : []));
      }),
      http.get(apiUrl(`/customers/${grace.id}`), () => HttpResponse.json({ data: grace })),
    );
    const { user, router } = renderApp('/dashboard');
    await user.click((await screen.findAllByRole('button', { name: 'Search' }))[0]!);

    await user.type(searchBox(), 'grace');
    const result = await within(palette()).findByRole('option', { name: /Grace Hopper/ });
    expect(searched).toBe('grace');
    expect(result).toHaveTextContent('Navy Labs');

    await user.click(result);
    expect(
      await screen.findByRole('heading', { name: 'Grace Hopper', level: 1 }),
    ).toBeInTheDocument();
    expect(router.state.location.pathname).toBe(`/customers/${grace.id}`);
  });

  it('starts adding a customer from anywhere', async () => {
    const { user } = renderApp('/settings');
    await screen.findByRole('heading', { name: 'Settings' });

    await user.keyboard('{Control>}k{/Control}');
    await user.type(searchBox(), 'add cust');
    await user.keyboard('{Enter}');

    expect(await screen.findByRole('dialog', { name: 'Add customer' })).toBeInTheDocument();
  });

  it('says when nothing matches', async () => {
    const { user } = renderApp('/dashboard');
    await user.click((await screen.findAllByRole('button', { name: 'Search' }))[0]!);
    await user.type(searchBox(), 'zzzz');
    expect(await within(palette()).findByText('No results for “zzzz”')).toBeInTheDocument();
  });
});

async function findNav() {
  await screen.findAllByRole('navigation', { name: 'Main' });
  return desktopNav();
}

describe('stacked modals', () => {
  it('Escape closes only the topmost: the palette over a dialog leaves the dialog (and its edits) open', async () => {
    const { user } = renderApp('/customers');
    await user.click((await screen.findAllByRole('button', { name: 'Add customer' }))[0]!);
    const form = screen.getByRole('dialog', { name: 'Add customer' });
    await user.type(within(form).getByRole('textbox', { name: /First name/ }), 'Ada');

    await user.keyboard('{Control>}k{/Control}');
    expect(screen.getByRole('dialog', { name: 'Search and commands' })).toBeInTheDocument();
    await user.keyboard('{Escape}');

    expect(screen.queryByRole('dialog', { name: 'Search and commands' })).not.toBeInTheDocument();
    const still = screen.getByRole('dialog', { name: 'Add customer' });
    expect(within(still).getByRole('textbox', { name: /First name/ })).toHaveValue('Ada');
  });
});
