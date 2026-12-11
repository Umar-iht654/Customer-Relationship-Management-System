import { screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { renderApp } from '../../test/render.tsx';
import { server, signedIn } from '../../test/server.ts';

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

async function findNav() {
  await screen.findAllByRole('navigation', { name: 'Main' });
  return desktopNav();
}
