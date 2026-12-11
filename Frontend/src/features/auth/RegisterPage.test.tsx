import { screen, waitFor, within } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { beforeEach, describe, expect, it } from 'vitest';
import type { AuthResult, RegisterRequest } from '../../api/types.ts';
import { authResult, testUser } from '../../test/fixtures.ts';
import { renderApp } from '../../test/render.tsx';
import { apiError, apiUrl, server, signedIn } from '../../test/server.ts';
import { detectTimeZone } from './registerForm.ts';

const PASSWORD = 'correct horse battery staple';

/** A register endpoint that records what it was sent and signs the new user in. */
function serveRegister() {
  const sent: RegisterRequest[] = [];
  server.use(
    http.post(apiUrl('/auth/register'), async ({ request }) => {
      const body = (await request.json()) as RegisterRequest;
      sent.push(body);
      const result: AuthResult = {
        ...authResult('new-user-token'),
        user: { ...testUser, name: body.name, businessName: body.businessName, email: body.email },
      };
      return HttpResponse.json({ data: result }, { status: 201 });
    }),
  );
  return sent;
}

const field = (name: RegExp) => screen.getByRole('textbox', { name });
const password = () => screen.getByLabelText(/^Password/, { selector: 'input' });

async function fillForm(
  user: ReturnType<typeof renderApp>['user'],
  overrides: Partial<Record<string, string>> = {},
) {
  const values = {
    name: 'Jane Doe',
    business: 'Doe Plumbing',
    email: 'Jane@Doe.co.uk',
    password: PASSWORD,
    ...overrides,
  };
  await user.type(field(/Your name/), values.name);
  await user.type(field(/Business name/), values.business);
  await user.type(field(/Email/), values.email);
  await user.type(password(), values.password);
}

let sent: RegisterRequest[];
beforeEach(() => {
  sent = serveRegister();
});

describe('getting to the sign-up page', () => {
  it('is linked from the home page and the login page, and links back', async () => {
    const { user, router } = renderApp('/');
    await user.click(await screen.findByRole('link', { name: 'Create an account' }));
    expect(await screen.findByRole('heading', { name: 'Create your account' })).toBeInTheDocument();

    await user.click(screen.getByRole('link', { name: 'Log in' }));
    expect(await screen.findByRole('heading', { name: 'Log in' })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/login');

    // An email typed on one page carries over to the other.
    await user.type(screen.getByLabelText('Email'), 'jane@doe.co.uk');
    await user.click(screen.getByRole('link', { name: 'Create an account' }));
    expect(await screen.findByRole('textbox', { name: /Email/ })).toHaveValue('jane@doe.co.uk');
  });

  it('sends people who are already signed in on to the dashboard', async () => {
    server.use(signedIn);
    const { router } = renderApp('/register');

    expect(await screen.findByRole('heading', { name: 'Dashboard' })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/dashboard');
  });
});

describe('signing up', () => {
  it('checks every field before sending, and focuses the first problem', async () => {
    const { user } = renderApp('/register');
    await screen.findByRole('heading', { name: 'Create your account' });

    await user.click(screen.getByRole('button', { name: 'Create account' }));

    expect(field(/Your name/)).toHaveAccessibleDescription('Enter your name');
    expect(field(/Your name/)).toHaveFocus();
    expect(field(/Business name/)).toHaveAccessibleDescription('Enter your business name');
    expect(field(/Email/)).toHaveAccessibleDescription('Enter your email address');
    expect(password()).toHaveAccessibleDescription('Choose a password');
    expect(sent).toEqual([]);
  });

  it("guides the password to the API's minimum length", async () => {
    const { user } = renderApp('/register');
    await screen.findByRole('heading', { name: 'Create your account' });

    expect(password()).toHaveAccessibleDescription(
      expect.stringContaining('At least 15 characters'),
    );
    await user.type(password(), 'too short');
    expect(password()).toHaveAccessibleDescription('6 more characters to go');
    await user.tab();
    expect(password()).toHaveAccessibleDescription('Use at least 15 characters (6 more)');
    await user.type(password(), ' but now ok');
    expect(password()).toHaveAccessibleDescription('Long enough');
  });

  it('lets you show and hide the password', async () => {
    const { user } = renderApp('/register');
    await screen.findByRole('heading', { name: 'Create your account' });
    await user.type(password(), 'secret phrase');

    expect(password()).toHaveAttribute('type', 'password');
    await user.click(screen.getByRole('button', { name: 'Show password' }));
    expect(password()).toHaveAttribute('type', 'text');
    await user.click(screen.getByRole('button', { name: 'Hide password' }));
    expect(password()).toHaveAttribute('type', 'password');
  });

  it('creates the account, signs the user in and opens the dashboard', async () => {
    const { user, router } = renderApp('/register');
    await screen.findByRole('heading', { name: 'Create your account' });

    await fillForm(user, { name: '  Jane Doe ' });
    await user.click(screen.getByRole('button', { name: 'Create account' }));

    expect(await screen.findByRole('heading', { name: 'Dashboard' })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/dashboard');
    expect(sent).toEqual([
      {
        name: 'Jane Doe',
        businessName: 'Doe Plumbing',
        email: 'jane@doe.co.uk',
        password: PASSWORD,
        ...(detectTimeZone() && { timezone: detectTimeZone() }),
      },
    ]);
    expect(screen.getByRole('region', { name: 'Notifications' })).toHaveTextContent(
      'Welcome, Jane!',
    );
    expect(screen.getAllByText('Doe Plumbing')[0]).toBeInTheDocument(); // signed in as the new user
  });

  it('returns to the page the visitor was trying to open', async () => {
    const { user, router } = renderApp('/customers');
    await user.click(await screen.findByRole('link', { name: 'Create an account' }));
    await screen.findByRole('heading', { name: 'Create your account' });

    await fillForm(user);
    await user.click(screen.getByRole('button', { name: 'Create account' }));

    expect(await screen.findByRole('heading', { name: 'Customers', level: 1 })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/customers');
  });
});

describe('when sign-up fails', () => {
  it('explains an existing account and offers to log in with that email', async () => {
    server.use(
      http.post(apiUrl('/auth/register'), () =>
        apiError(409, 'CONFLICT', 'An account with this email already exists'),
      ),
    );
    const { user, router } = renderApp('/register');
    await screen.findByRole('heading', { name: 'Create your account' });
    await fillForm(user);
    await user.click(screen.getByRole('button', { name: 'Create account' }));

    const email = field(/Email/);
    await waitFor(() =>
      expect(email).toHaveAccessibleDescription(
        expect.stringContaining('An account with this email already exists'),
      ),
    );
    expect(email).toHaveFocus();

    await user.click(screen.getByRole('link', { name: 'Log in with this email instead' }));
    expect(await screen.findByRole('heading', { name: 'Log in' })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/login');
    expect(screen.getByLabelText('Email')).toHaveValue('jane@doe.co.uk');
    expect(screen.getByLabelText('Password')).toHaveFocus();
  });

  it('keeps the "already exists" message when focus just leaves the email field', async () => {
    // Clicking "Log in instead" blurs the email first; if that cleared the message, the
    // link would jump away from the pointer before the click landed.
    server.use(http.post(apiUrl('/auth/register'), () => apiError(409, 'CONFLICT', 'Taken')));
    const { user } = renderApp('/register');
    await screen.findByRole('heading', { name: 'Create your account' });
    await fillForm(user);
    await user.click(screen.getByRole('button', { name: 'Create account' }));
    await waitFor(() => expect(field(/Email/)).toHaveFocus());

    await user.tab(); // leave the email field without changing it

    expect(field(/Email/)).toHaveAccessibleDescription(
      expect.stringContaining('An account with this email already exists'),
    );
  });

  it('clears the "already exists" message once the email is changed', async () => {
    server.use(http.post(apiUrl('/auth/register'), () => apiError(409, 'CONFLICT', 'Taken')));
    const { user } = renderApp('/register');
    await screen.findByRole('heading', { name: 'Create your account' });
    await fillForm(user);
    await user.click(screen.getByRole('button', { name: 'Create account' }));
    await screen.findByRole('link', { name: 'Log in with this email instead' });

    await user.type(field(/Email/), 'x');

    expect(
      screen.queryByRole('link', { name: 'Log in with this email instead' }),
    ).not.toBeInTheDocument();
  });

  it.each([
    [429, 'RATE_LIMITED', 'Too many accounts created from this network. Try again later.'],
    [500, 'INTERNAL_ERROR', 'Something went wrong on our side'],
  ])('shows the API message for a %i, keeping what was typed', async (status, code, message) => {
    server.use(http.post(apiUrl('/auth/register'), () => apiError(status, code, message)));
    const { user } = renderApp('/register');
    await screen.findByRole('heading', { name: 'Create your account' });
    await fillForm(user);
    await user.click(screen.getByRole('button', { name: 'Create account' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(message);
    expect(field(/Your name/)).toHaveValue('Jane Doe');
    expect(screen.getByRole('button', { name: 'Create account' })).toBeEnabled();
  });

  it('explains when the server cannot be reached', async () => {
    server.use(http.post(apiUrl('/auth/register'), () => HttpResponse.error()));
    const { user } = renderApp('/register');
    await screen.findByRole('heading', { name: 'Create your account' });
    await fillForm(user);
    await user.click(screen.getByRole('button', { name: 'Create account' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Could not reach the server');
  });

  it("puts the API's validation errors on the right field", async () => {
    server.use(
      http.post(apiUrl('/auth/register'), () =>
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
    const { user } = renderApp('/register');
    await screen.findByRole('heading', { name: 'Create your account' });
    await fillForm(user, { email: 'jane@exämple.com' });
    await user.click(screen.getByRole('button', { name: 'Create account' }));

    await waitFor(() =>
      expect(field(/Email/)).toHaveAccessibleDescription('Must be a valid email address'),
    );
    expect(within(screen.getByRole('main')).queryByRole('alert')).not.toBeInTheDocument();
  });
});
