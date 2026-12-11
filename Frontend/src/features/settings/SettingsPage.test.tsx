import { screen, waitFor, within } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { beforeEach, describe, expect, it } from 'vitest';
import type { Session } from '../../api/types.ts';
import { session, testUser } from '../../test/fixtures.ts';
import { renderApp } from '../../test/render.tsx';
import { apiError, apiUrl, server, signedIn } from '../../test/server.ts';

const IPHONE_UA =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';
const otherSessionId = '22222222-2222-4222-8222-222222222222';

/** A sessions endpoint backed by a list that DELETE really shrinks. */
function serveSessions(initial: Session[]) {
  let sessions = initial;
  const revoked: string[] = [];
  server.use(
    http.get(apiUrl('/auth/sessions'), () => HttpResponse.json({ data: sessions })),
    http.delete(apiUrl('/auth/sessions/:id'), ({ params }) => {
      revoked.push(String(params.id));
      sessions = sessions.filter((s) => s.id !== params.id);
      return new HttpResponse(null, { status: 204 });
    }),
  );
  return revoked;
}

beforeEach(() => server.use(signedIn));

describe('settings', () => {
  it('shows the profile, ready to edit, with the email fixed', async () => {
    renderApp('/settings');

    const profile = await screen.findByRole('form', { name: 'Profile' });
    expect(within(profile).getByRole('textbox', { name: /^Name/ })).toHaveValue(testUser.name);
    expect(within(profile).getByRole('textbox', { name: /^Business name/ })).toHaveValue(
      testUser.businessName,
    );
    expect(within(profile).getByRole('combobox', { name: /^Time zone/ })).toHaveValue(
      testUser.timezone,
    );
    const email = within(profile).getByRole('textbox', { name: /^Email/ });
    expect(email).toHaveValue(testUser.email);
    expect(email).toBeDisabled();
    // Nothing to save until something changes.
    expect(within(profile).getByRole('button', { name: 'Save changes' })).toBeDisabled();
  });

  it('lists active sessions and marks this device', async () => {
    serveSessions([
      session({ current: true }),
      session({
        id: otherSessionId,
        current: false,
        userAgent: IPHONE_UA,
        ipAddress: '198.51.100.4',
      }),
    ]);
    renderApp('/settings');

    const sessions = await screen.findByRole('region', { name: 'Active sessions' });
    const [current, other] = await within(sessions).findAllByRole('listitem');
    expect(current).toHaveTextContent('Chrome on Windows');
    expect(current).toHaveTextContent('This device');
    // This device signs out on its own; other devices are signed out remotely.
    expect(within(current!).getByRole('button', { name: 'Sign out of this device' })).toBeVisible();
    expect(other).toHaveTextContent('Safari on iOS');
    expect(other).toHaveTextContent('198.51.100.4');
  });

  it('signs out of this device only, back to the login page', async () => {
    serveSessions([session({ current: true }), session({ id: otherSessionId, current: false })]);
    let loggedOut = false;
    let loggedOutEverywhere = false;
    server.use(
      http.post(apiUrl('/auth/logout'), () => {
        loggedOut = true;
        return new HttpResponse(null, { status: 204 });
      }),
      http.post(apiUrl('/auth/logout-all'), () => {
        loggedOutEverywhere = true;
        return new HttpResponse(null, { status: 204 });
      }),
    );
    const { user, router } = renderApp('/settings');

    await user.click(await screen.findByRole('button', { name: 'Sign out of this device' }));

    expect(await screen.findByRole('heading', { name: 'Log in' })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/login');
    expect(loggedOut).toBe(true);
    expect(loggedOutEverywhere).toBe(false);
  });

  it('signs out another session', async () => {
    const revoked = serveSessions([
      session({ current: true }),
      session({ id: otherSessionId, current: false, userAgent: IPHONE_UA }),
    ]);
    const { user } = renderApp('/settings');

    await user.click(await screen.findByRole('button', { name: 'Sign out Safari on iOS' }));

    await waitFor(() => expect(screen.queryByText('Safari on iOS')).not.toBeInTheDocument());
    expect(revoked).toEqual([otherSessionId]);
    expect(screen.getByText("You're only signed in on this device.")).toBeInTheDocument();
  });

  it('shows why a session could not be signed out', async () => {
    serveSessions([session({ current: true }), session({ id: otherSessionId, current: false })]);
    server.use(
      http.delete(apiUrl('/auth/sessions/:id'), () =>
        apiError(404, 'NOT_FOUND', 'Session not found'),
      ),
    );
    const { user } = renderApp('/settings');

    const rows = await within(
      await screen.findByRole('region', { name: 'Active sessions' }),
    ).findAllByRole('listitem');
    await user.click(within(rows[1]!).getByRole('button', { name: /Sign out/ }));

    expect(await within(rows[1]!).findByRole('alert')).toHaveTextContent('Session not found');
  });

  it('signs out everywhere after confirming, then returns to the login page', async () => {
    let loggedOutAll = false;
    server.use(
      http.post(apiUrl('/auth/logout-all'), () => {
        loggedOutAll = true;
        return new HttpResponse(null, { status: 204 });
      }),
    );
    const { user, router } = renderApp('/settings');

    await user.click(await screen.findByRole('button', { name: 'Sign out everywhere' }));
    expect(loggedOutAll).toBe(false); // nothing happens until confirmed
    expect(screen.getByText('This signs you out here too.')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(screen.queryByText('This signs you out here too.')).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Sign out everywhere' }));
    await user.click(screen.getByRole('button', { name: 'Yes, sign out everywhere' }));

    expect(await screen.findByRole('heading', { name: 'Log in' })).toBeInTheDocument();
    expect(loggedOutAll).toBe(true);
    expect(router.state.location.pathname).toBe('/login');
  });
});
