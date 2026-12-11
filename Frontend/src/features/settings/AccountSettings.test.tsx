/**
 * Editing the profile and changing the password in Settings, against a mock API that
 * stores the user like the real one.
 */
import { screen, waitFor, within } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { beforeEach, describe, expect, it } from 'vitest';
import type { ChangePasswordRequest, UpdateProfileRequest, User } from '../../api/types.ts';
import { session, testUser } from '../../test/fixtures.ts';
import { renderApp } from '../../test/render.tsx';
import { apiError, apiUrl, server, signedIn } from '../../test/server.ts';

const CURRENT = 'correct horse battery staple';
const NEW = 'a much longer new passphrase';

interface Store {
  user: User;
  profileUpdates: UpdateProfileRequest[];
  passwordChanges: ChangePasswordRequest[];
  sessionLoads: number;
}

function serve(): Store {
  const store: Store = {
    user: { ...testUser },
    profileUpdates: [],
    passwordChanges: [],
    sessionLoads: 0,
  };
  server.use(
    signedIn,
    http.patch(apiUrl('/auth/me'), async ({ request }) => {
      const body = (await request.json()) as UpdateProfileRequest;
      store.profileUpdates.push(body);
      Object.assign(store.user, body);
      return HttpResponse.json({ data: store.user });
    }),
    http.post(apiUrl('/auth/password'), async ({ request }) => {
      const body = (await request.json()) as ChangePasswordRequest;
      store.passwordChanges.push(body);
      if (body.currentPassword !== CURRENT) {
        return HttpResponse.json(
          {
            error: {
              code: 'VALIDATION_ERROR',
              message: 'Your current password is incorrect',
              details: [{ path: 'body.currentPassword', message: 'is incorrect' }],
              requestId: 'r',
            },
          },
          { status: 400 },
        );
      }
      return HttpResponse.json({ data: { otherSessionsSignedOut: 2 } });
    }),
    http.get(apiUrl('/auth/sessions'), () => {
      store.sessionLoads += 1;
      return HttpResponse.json({ data: [session()] });
    }),
  );
  return store;
}

const profile = () => screen.findByRole('form', { name: 'Profile' });
const passwordForm = () => screen.findByRole('form', { name: 'Change password' });
const notifications = () => screen.getByRole('region', { name: 'Notifications' });

let store: Store;
beforeEach(() => {
  store = serve();
});

describe('editing the profile', () => {
  it('saves only what changed, and shows the new names across the app', async () => {
    const { user } = renderApp('/settings');
    const form = await profile();

    const name = within(form).getByRole('textbox', { name: /^Name/ });
    await user.clear(name);
    await user.type(name, '  Grace Hopper ');
    const business = within(form).getByRole('textbox', { name: /^Business name/ });
    await user.clear(business);
    await user.type(business, 'Navy Labs');
    await user.click(within(form).getByRole('button', { name: 'Save changes' }));

    await waitFor(() => expect(notifications()).toHaveTextContent('Profile saved'));
    expect(store.profileUpdates).toEqual([{ name: 'Grace Hopper', businessName: 'Navy Labs' }]);
    // The sidebar's workspace name comes from the same signed-in user.
    expect(screen.getAllByRole('button', { name: 'Account menu' })[0]).toHaveTextContent(
      'Navy Labs',
    );
    expect(within(form).getByRole('button', { name: 'Save changes' })).toBeDisabled();
  });

  it('changes the time zone, and says what it affects', async () => {
    const { user } = renderApp('/settings');
    const form = await profile();

    await user.selectOptions(
      within(form).getByRole('combobox', { name: /^Time zone/ }),
      'Asia/Tokyo',
    );
    await user.click(within(form).getByRole('button', { name: 'Save changes' }));

    await waitFor(() => expect(store.profileUpdates).toEqual([{ timezone: 'Asia/Tokyo' }]));
    expect(notifications()).toHaveTextContent('Dates and the dashboard now use Asia/Tokyo.');
  });

  it('checks the fields before sending, and can discard changes', async () => {
    const { user } = renderApp('/settings');
    const form = await profile();

    const name = within(form).getByRole('textbox', { name: /^Name/ });
    await user.clear(name);
    await user.click(within(form).getByRole('button', { name: 'Save changes' }));

    expect(within(form).getByText('Enter your name')).toBeInTheDocument();
    await waitFor(() => expect(name).toHaveFocus());
    expect(store.profileUpdates).toEqual([]);

    await user.click(within(form).getByRole('button', { name: 'Discard changes' }));
    expect(name).toHaveValue(testUser.name);
    expect(within(form).queryByText('Enter your name')).not.toBeInTheDocument();
  });

  it("shows the API's field errors on the field (paths like body.timezone)", async () => {
    server.use(
      http.patch(apiUrl('/auth/me'), () =>
        HttpResponse.json(
          {
            error: {
              code: 'VALIDATION_ERROR',
              message: 'Request validation failed',
              details: [{ path: 'body.timezone', message: 'must be an IANA time zone name' }],
              requestId: 'r',
            },
          },
          { status: 400 },
        ),
      ),
    );
    const { user } = renderApp('/settings');
    const form = await profile();

    await user.selectOptions(
      within(form).getByRole('combobox', { name: /^Time zone/ }),
      'Asia/Tokyo',
    );
    await user.click(within(form).getByRole('button', { name: 'Save changes' }));

    expect(await within(form).findByText('Must be an IANA time zone name')).toBeInTheDocument();
    expect(within(form).getByRole('combobox', { name: /^Time zone/ })).toHaveAttribute(
      'aria-invalid',
      'true',
    );
  });
});

describe('changing the password', () => {
  async function fill(
    user: ReturnType<typeof renderApp>['user'],
    values: { current?: string; next?: string; confirm?: string },
  ) {
    const form = await passwordForm();
    if (values.current)
      await user.type(within(form).getByLabelText(/^Current password/), values.current);
    if (values.next) await user.type(within(form).getByLabelText(/^New password/), values.next);
    if (values.confirm)
      await user.type(within(form).getByLabelText(/^Confirm new password/), values.confirm);
    await user.click(within(form).getByRole('button', { name: 'Change password' }));
    return form;
  }

  it('changes it, clears the form, and says other devices were signed out', async () => {
    const { user } = renderApp('/settings');
    await screen.findByRole('region', { name: 'Active sessions' });
    const loadsBefore = store.sessionLoads;

    const form = await fill(user, { current: CURRENT, next: NEW, confirm: NEW });

    await waitFor(() => expect(notifications()).toHaveTextContent('Password changed'));
    expect(notifications()).toHaveTextContent(
      "Signed out of 2 other devices. You're still signed in here.",
    );
    expect(store.passwordChanges).toEqual([{ currentPassword: CURRENT, newPassword: NEW }]);
    expect(within(form).getByLabelText(/^Current password/)).toHaveValue('');
    expect(within(form).getByLabelText(/^New password/)).toHaveValue('');
    // The sessions list reloads, now without the signed-out devices.
    await waitFor(() => expect(store.sessionLoads).toBeGreaterThan(loadsBefore));
  });

  it('checks the new password before sending: length, match, and that it changes', async () => {
    const { user } = renderApp('/settings');

    let form = await fill(user, { current: CURRENT, next: 'too short', confirm: 'too short' });
    expect(within(form).getByText(/Use at least 15 characters/)).toBeInTheDocument();

    await user.clear(within(form).getByLabelText(/^New password/));
    await user.type(within(form).getByLabelText(/^New password/), NEW);
    await user.click(within(form).getByRole('button', { name: 'Change password' }));
    expect(within(form).getByText("This doesn't match the new password")).toBeInTheDocument();

    await user.clear(within(form).getByLabelText(/^New password/));
    await user.type(within(form).getByLabelText(/^New password/), CURRENT);
    await user.click(within(form).getByRole('button', { name: 'Change password' }));
    form = await passwordForm();
    expect(
      within(form).getByText('Choose a password different from your current one'),
    ).toBeInTheDocument();
    expect(store.passwordChanges).toEqual([]);
  });

  it('explains a wrong current password on that field, keeping the new one typed', async () => {
    const { user } = renderApp('/settings');

    const form = await fill(user, { current: 'not my password', next: NEW, confirm: NEW });

    expect(await within(form).findByText("That isn't your current password")).toBeInTheDocument();
    const current = within(form).getByLabelText(/^Current password/);
    expect(current).toHaveAttribute('aria-invalid', 'true');
    await waitFor(() => expect(current).toHaveFocus());
    expect(within(form).getByLabelText(/^New password/)).toHaveValue(NEW);
    // Still signed in: a wrong password here isn't a session problem.
    expect(screen.getByRole('heading', { name: 'Settings' })).toBeInTheDocument();
  });

  it('shows a rate limit as a message on the form', async () => {
    server.use(
      http.post(apiUrl('/auth/password'), () =>
        apiError(
          429,
          'RATE_LIMITED',
          'Too many incorrect password attempts, please try again later',
        ),
      ),
    );
    const { user } = renderApp('/settings');

    const form = await fill(user, { current: CURRENT, next: NEW, confirm: NEW });

    expect(await within(form).findByRole('alert')).toHaveTextContent(
      'Too many incorrect password attempts',
    );
  });
});
