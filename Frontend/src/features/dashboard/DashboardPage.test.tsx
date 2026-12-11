import { screen, waitFor, within } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { beforeEach, describe, expect, it } from 'vitest';
import type { ActivityItem } from '../../api/types.ts';
import { contactStats, customerStats } from '../../test/fixtures.ts';
import { renderApp } from '../../test/render.tsx';
import { apiError, apiUrl, server, signedIn } from '../../test/server.ts';

const ref = (firstName: string, lastName: string, id: string) => ({
  id,
  firstName,
  lastName,
  company: 'Navy Labs',
  status: 'INTERESTED' as const,
});

const stats = customerStats({
  totals: { customers: 42, openPipeline: 30, won: 9, lost: 3, winRate: 0.75 },
  newCustomers: { current: 12, previous: 8, change: 0.5 },
  newCustomersOverTime: [
    { bucket: '2026-01-01', count: 5 },
    { bucket: '2026-01-02', count: 7 },
  ],
  byStatus: [
    { status: 'NEW_LEAD', count: 20, share: 0.476 },
    { status: 'WON', count: 9, share: 0.214 },
  ],
  bySource: [
    { source: 'REFERRAL', count: 25, share: 0.595 },
    { source: 'WEBSITE', count: 17, share: 0.405 },
    { source: 'INSTAGRAM', count: 0, share: 0 },
  ],
});

const contacts = contactStats({
  interactions: { current: 18, previous: 24, change: -0.25 },
  customersContacted: 6,
  averagePerContactedCustomer: 3,
  needsFollowUp: {
    staleAfterDays: 30,
    count: 7,
    customers: [
      {
        customer: ref('Grace', 'Hopper', '00000000-0000-4000-8000-000000000001'),
        lastContactDate: '2025-11-01T10:00:00.000Z',
        daysSinceContact: 45,
      },
      {
        customer: ref('Alan', 'Turing', '00000000-0000-4000-8000-000000000002'),
        lastContactDate: null,
        daysSinceContact: 60,
      },
    ],
  },
});

const activity: ActivityItem[] = [
  {
    kind: 'CONTACT_RECORDED',
    at: '2026-01-05T10:00:00.000Z',
    customer: ref('Grace', 'Hopper', '00000000-0000-4000-8000-000000000001'),
    contact: { id: 'c1', type: 'CALL', summary: 'Discussed the proposal', outcome: 'Wants a demo' },
  },
  {
    kind: 'CUSTOMER_ADDED',
    at: '2026-01-04T10:00:00.000Z',
    customer: ref('Alan', 'Turing', '00000000-0000-4000-8000-000000000002'),
    contact: null,
  },
];

/** Serves the dashboard data, recording which period each stats request asked for. */
function serveDashboard() {
  const periods: (string | null)[] = [];
  server.use(
    signedIn,
    http.get(apiUrl('/dashboard/customers'), ({ request }) => {
      periods.push(new URL(request.url).searchParams.get('period'));
      return HttpResponse.json({ data: stats });
    }),
    http.get(apiUrl('/dashboard/contact-history'), () => HttpResponse.json({ data: contacts })),
    http.get(apiUrl('/dashboard/activity'), () => HttpResponse.json({ data: activity })),
  );
  return periods;
}

const tile = (label: string) =>
  screen.getByRole('heading', { name: label, level: 3 }).closest('section')!;

beforeEach(() => serveDashboard());

describe('dashboard', () => {
  it('shows the headline numbers', async () => {
    renderApp('/dashboard');

    await screen.findByText('42');
    expect(tile('Total customers')).toHaveTextContent('42');
    expect(tile('Open pipeline')).toHaveTextContent('30');
    expect(tile('Win rate')).toHaveTextContent('75%');
    expect(tile('Win rate')).toHaveTextContent('9 won · 3 lost');
    expect(tile('Needs follow-up')).toHaveTextContent('7');
    expect(tile('Customers contacted')).toHaveTextContent('3 interactions each on average');
  });

  it('compares the period with the previous one, in words as well as colour', async () => {
    renderApp('/dashboard');

    await screen.findByText('42');
    expect(tile('New customers')).toHaveTextContent('+50%vs previous 30 days');
    expect(tile('Interactions')).toHaveTextContent('-25%vs previous 30 days');
  });

  it('switches the reporting period, and keeps it in the URL', async () => {
    const periods = serveDashboard();
    const { user, router } = renderApp('/dashboard');
    await screen.findByText('42');

    const picker = screen.getByRole('group', { name: 'Reporting period' });
    expect(within(picker).getByRole('button', { name: '30D' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );

    await user.click(within(picker).getByRole('button', { name: '12M' }));

    await waitFor(() => expect(periods).toContain('12m'));
    expect(router.state.location.search).toBe('?period=12m');
    expect(
      screen.getByText('Last 12 months, compared with the previous 12 months'),
    ).toBeInTheDocument();
  });

  it('offers every chart as a table', async () => {
    const { user } = renderApp('/dashboard');
    await screen.findByText('42');

    const chart = screen
      .getByRole('heading', { name: 'New customers', level: 2 })
      .closest('section')!;
    await user.click(within(chart).getByRole('button', { name: 'Show table' }));

    const table = within(chart).getByRole('table');
    expect(within(table).getAllByRole('row')).toHaveLength(3); // header + 2 days
    expect(table).toHaveTextContent('5');
    expect(table).toHaveTextContent('7');
    expect(within(chart).getByText(/12 in total/)).toBeInTheDocument();
  });

  it('breaks customers down by stage (in pipeline order) and by source', async () => {
    renderApp('/dashboard');
    await screen.findByText('42');

    const stages = within(screen.getByRole('region', { name: 'Customers by stage' })).getAllByRole(
      'listitem',
    );
    expect(stages.map((li) => li.textContent)).toEqual([
      'New lead2048%',
      'Contacted00%',
      'Interested00%',
      'Proposal sent00%',
      'Won921%',
      'Lost00%',
    ]);

    const sources = within(screen.getByRole('region', { name: 'Lead sources' })).getAllByRole(
      'listitem',
    );
    // Sources nobody came from are left out.
    expect(sources.map((li) => li.textContent)).toEqual(['Referral2560%', 'Website1741%']);
  });

  it('lists customers that need a follow-up and the recent activity', async () => {
    renderApp('/dashboard');
    await screen.findByText('42');

    const followUps = screen.getByRole('region', { name: 'Needs follow-up' });
    expect(followUps).toHaveTextContent('showing 2 of 7, longest first');
    expect(followUps).toHaveTextContent('Last contacted 45 days ago');
    expect(followUps).toHaveTextContent('Never contacted · added 60 days ago');

    const feed = screen.getByRole('region', { name: 'Recent activity' });
    expect(feed).toHaveTextContent('Call with Grace Hopper');
    expect(feed).toHaveTextContent('Discussed the proposal · Wants a demo');
    expect(feed).toHaveTextContent('Alan Turing added as a customer');
  });

  it('shows an error with a retry instead of the statistics when they fail to load', async () => {
    server.use(
      http.get(apiUrl('/dashboard/customers'), () => apiError(429, 'RATE_LIMITED', 'Slow down')),
    );
    renderApp('/dashboard');

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent("Couldn't load your statistics");
    expect(within(alert).getByRole('button', { name: 'Try again' })).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Overview' })).not.toBeInTheDocument();
    // Activity is independent, so it still shows.
    await waitFor(() =>
      expect(screen.getByRole('region', { name: 'Recent activity' })).toHaveTextContent(
        'Call with Grace Hopper',
      ),
    );
  });

  it('handles an empty account', async () => {
    server.use(
      http.get(apiUrl('/dashboard/customers'), () => HttpResponse.json({ data: customerStats() })),
      http.get(apiUrl('/dashboard/contact-history'), () =>
        HttpResponse.json({ data: contactStats() }),
      ),
      http.get(apiUrl('/dashboard/activity'), () => HttpResponse.json({ data: [] })),
    );
    renderApp('/dashboard');

    expect(await screen.findByText('No won or lost customers yet')).toBeInTheDocument();
    expect(tile('New customers')).toHaveTextContent('None in the previous 30 days');
    expect(screen.getByText("You're all caught up")).toBeInTheDocument();
    expect(screen.getByText('No activity yet')).toBeInTheDocument();
  });
});
