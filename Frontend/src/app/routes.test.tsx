import { screen } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';
import type { LoginRequest } from '../api/types.ts';
import { authResult, customer, testUser } from '../test/fixtures.ts';
import { renderApp } from '../test/render.tsx';
import { apiError, apiUrl, server } from '../test/server.ts';

const signedIn = http.post(apiUrl('/auth/refresh'), () =>
  HttpResponse.json({ data: authResult() }),
);

const customerList = http.get(apiUrl('/customers'), () =>
  HttpResponse.json({
    data: [customer({ firstName: 'Grace', lastName: 'Hopper', status: 'WON' })],
    meta: { page: 1, pageSize: 20, total: 1, totalPages: 1 },
  }),
);

describe('routing and authentication', () => {
  it('shows the public home page without signing in', async () => {
    renderApp('/');

    expect(
      await screen.findByRole('heading', { name: 'Customer Relationship Management System' }),
    ).toBeInTheDocument();
  });

  it('sends signed-out visitors to the login page, then back where they were going', async () => {
    let credentials: LoginRequest | undefined;
    server.use(
      customerList,
      http.post(apiUrl('/auth/login'), async ({ request }) => {
        credentials = (await request.json()) as LoginRequest;
        return HttpResponse.json({ data: authResult() });
      }),
    );
    const { user, router } = renderApp('/customers');

    expect(await screen.findByRole('heading', { name: 'Log in' })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/login');

    await user.type(screen.getByLabelText('Email'), testUser.email);
    await user.type(screen.getByLabelText('Password'), 'correct horse battery');
    await user.click(screen.getByRole('button', { name: 'Log in' }));

    expect(await screen.findByRole('heading', { name: 'Customers' })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/customers');
    expect(credentials).toEqual({ email: testUser.email, password: 'correct horse battery' });
    expect(await screen.findByText('Grace Hopper')).toBeInTheDocument();
  });

  it("shows the API's message when login fails", async () => {
    server.use(
      http.post(apiUrl('/auth/login'), () =>
        apiError(401, 'INVALID_CREDENTIALS', 'Wrong email or password'),
      ),
    );
    const { user } = renderApp('/login');

    await user.type(await screen.findByLabelText('Email'), testUser.email);
    await user.type(screen.getByLabelText('Password'), 'wrong password');
    await user.click(screen.getByRole('button', { name: 'Log in' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Wrong email or password');
  });

  it('restores the session from the refresh cookie on page load', async () => {
    server.use(signedIn);
    renderApp('/dashboard');

    expect(await screen.findByRole('heading', { name: 'Dashboard' })).toBeInTheDocument();
    expect(screen.getByText(/Welcome back, Ada Lovelace/)).toBeInTheDocument();
    expect(screen.getByText(testUser.businessName)).toBeInTheDocument();
  });

  it('redirects signed-in users away from the login page', async () => {
    server.use(signedIn);
    const { router } = renderApp('/login');

    expect(await screen.findByRole('heading', { name: 'Dashboard' })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/dashboard');
  });

  it('logs out and returns to the login page', async () => {
    server.use(
      signedIn,
      http.post(apiUrl('/auth/logout'), () => new HttpResponse(null, { status: 204 })),
    );
    const { user, router } = renderApp('/dashboard');

    await user.click(await screen.findByRole('button', { name: 'Log out' }));

    expect(await screen.findByRole('heading', { name: 'Log in' })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/login');
  });

  it('returns to the login page when the session ends while in use', async () => {
    let refreshes = 0;
    server.use(
      // Signed in on load; the session has expired by the time the token needs refreshing.
      http.post(apiUrl('/auth/refresh'), () =>
        ++refreshes === 1
          ? HttpResponse.json({ data: authResult() })
          : apiError(401, 'SESSION_EXPIRED'),
      ),
      http.get(apiUrl('/customers'), () => apiError(401, 'TOKEN_EXPIRED')),
    );
    const { router } = renderApp('/customers');

    expect(await screen.findByRole('heading', { name: 'Log in' })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/login');
  });

  it('shows an error with a retry button when the session check fails', async () => {
    server.use(
      http.post(apiUrl('/auth/refresh'), () => apiError(429, 'RATE_LIMITED', 'Slow down')),
    );
    renderApp('/dashboard');

    expect(await screen.findByRole('alert')).toHaveTextContent('Slow down');
    expect(screen.getByRole('button', { name: 'Try again' })).toBeInTheDocument();
  });

  it('shows a not-found page for unknown URLs', async () => {
    renderApp('/no-such-page');

    expect(await screen.findByRole('heading', { name: 'Page not found' })).toBeInTheDocument();
  });
});
