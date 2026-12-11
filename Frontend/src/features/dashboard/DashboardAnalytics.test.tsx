/**
 * The dashboard's interaction analytics (by type, most contacted) and its reminders
 * summary, from the API's contact statistics and reminder endpoints.
 */
import { screen, within } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { beforeEach, describe, expect, it } from 'vitest';
import type { Reminder } from '../../api/types.ts';
import { contactStats } from '../../test/fixtures.ts';
import { renderApp } from '../../test/render.tsx';
import { apiUrl, server, signedIn } from '../../test/server.ts';

const person = (firstName: string, lastName: string, n: number) => ({
  id: `00000000-0000-4000-8000-00000000000${n}`,
  firstName,
  lastName,
  company: null,
  status: 'INTERESTED' as const,
});

const contacts = contactStats({
  interactions: { current: 10, previous: 5, change: 1 },
  customersContacted: 3,
  averagePerContactedCustomer: 3.3,
  byType: [
    { type: 'CALL', count: 2, share: 0.2 },
    { type: 'EMAIL', count: 6, share: 0.6 },
    { type: 'MEETING', count: 2, share: 0.2 },
    { type: 'MESSAGE', count: 0, share: 0 },
    { type: 'OTHER', count: 0, share: 0 },
  ],
  mostContacted: [
    {
      customer: person('Grace', 'Hopper', 1),
      interactions: 6,
      lastContactDate: '2026-01-04T10:00:00.000Z',
    },
    {
      customer: person('Alan', 'Turing', 2),
      interactions: 3,
      lastContactDate: '2026-01-02T10:00:00.000Z',
    },
  ],
});

const reminder = (title: string, dueDate: string): Reminder => ({
  id: `00000000-0000-4000-b000-${title.length.toString().padStart(12, '0')}`,
  customerId: person('Grace', 'Hopper', 1).id,
  title,
  dueDate,
  completed: false,
  createdAt: '2026-01-01T09:00:00.000Z',
  updatedAt: '2026-01-01T09:00:00.000Z',
  customer: {
    id: person('Grace', 'Hopper', 1).id,
    firstName: 'Grace',
    lastName: 'Hopper',
    company: null,
  },
});

beforeEach(() => {
  server.use(
    signedIn,
    http.get(apiUrl('/dashboard/contact-history'), () => HttpResponse.json({ data: contacts })),
    http.get(apiUrl('/reminders/counts'), () =>
      HttpResponse.json({ data: { overdue: 2, today: 1, upcoming: 4, open: 7, completed: 3 } }),
    ),
    http.get(apiUrl('/reminders'), () =>
      HttpResponse.json({
        data: [reminder('Chase the invoice', '2020-01-01T09:00:00.000Z')],
        meta: { limit: 25, hasMore: false, nextCursor: null },
      }),
    ),
  );
});

describe('dashboard analytics', () => {
  it('breaks interactions down by type, most common first, for the period', async () => {
    renderApp('/dashboard');
    const card = await screen.findByRole('region', { name: 'Interactions by type' });

    const rows = await within(card).findAllByRole('listitem');
    expect(rows.map((li) => li.textContent)).toEqual([
      'Email660%',
      'Call220%',
      'Meeting220%',
      'Message00%',
      'Other00%',
    ]);
    expect(card).toHaveTextContent('Last 30 days');
  });

  it('ranks the most contacted customers, linking to them', async () => {
    renderApp('/dashboard');
    const card = await screen.findByRole('region', { name: 'Most contacted' });

    const rows = await within(card).findAllByRole('listitem');
    expect(rows).toHaveLength(2);
    expect(rows[0]).toHaveTextContent('1');
    expect(rows[0]).toHaveTextContent('Grace Hopper');
    expect(rows[0]).toHaveTextContent('6 interactions');
    expect(rows[1]).toHaveTextContent('Alan Turing');
    expect(within(rows[0]!).getByRole('link', { name: 'Grace Hopper' })).toHaveAttribute(
      'href',
      '/customers/00000000-0000-4000-8000-000000000001',
    );
  });

  it('says when nobody was contacted in the period', async () => {
    server.use(
      http.get(apiUrl('/dashboard/contact-history'), () =>
        HttpResponse.json({ data: contactStats() }),
      ),
    );
    renderApp('/dashboard');
    const card = await screen.findByRole('region', { name: 'Most contacted' });
    expect(await within(card).findByText('No interactions in this period')).toBeInTheDocument();
  });

  it("explains when the next reminders can't load, instead of loading forever", async () => {
    server.use(
      http.get(apiUrl('/reminders'), () =>
        HttpResponse.json(
          { error: { code: 'FORBIDDEN', message: 'Not allowed', requestId: 'r' } },
          { status: 403 },
        ),
      ),
    );
    renderApp('/dashboard');
    const card = await screen.findByRole('region', { name: 'Reminders' });
    expect(await within(card).findByRole('alert')).toHaveTextContent(
      "Couldn't load your next reminders",
    );
  });

  it('summarises reminders, linking each count to its view, with the next to do', async () => {
    renderApp('/dashboard');
    const card = await screen.findByRole('region', { name: 'Reminders' });

    const counts = within(card).getByRole('list', { name: 'Reminder counts' });
    expect(await within(counts).findByRole('link', { name: 'Overdue: 2' })).toHaveAttribute(
      'href',
      '/reminders?view=overdue',
    );
    expect(within(counts).getByRole('link', { name: 'Due today: 1' })).toHaveAttribute(
      'href',
      '/reminders?view=today',
    );
    expect(within(counts).getByRole('link', { name: 'Upcoming: 4' })).toBeInTheDocument();
    const next = await within(card).findByRole('list', { name: 'Next up' });
    expect(next).toHaveTextContent('Chase the invoice');
    expect(within(card).getByRole('link', { name: 'View all' })).toHaveAttribute(
      'href',
      '/reminders',
    );
  });
});
