/**
 * Notes on a customer's profile, against a stateful mock API: notes are stored, listed newest
 * first a page at a time, and edits set `editedAt` like the real API, so the tests check the
 * list really refetches after each change. The test user's time zone is Europe/London.
 */
import { screen, waitFor, within } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { beforeEach, describe, expect, it } from 'vitest';
import type { CreateNoteRequest, Note, UpdateNoteRequest } from '../../api/types.ts';
import { customer, note } from '../../test/fixtures.ts';
import { renderApp } from '../../test/render.tsx';
import { apiError, apiUrl, server, signedIn } from '../../test/server.ts';

const GRACE_ID = '00000000-0000-4000-8000-0000000000b1';
const PROFILE = `/customers/${GRACE_ID}`;

interface Store {
  notes: Note[];
  requests: { method: string; path: string; body?: unknown }[];
}

let clock = Date.parse('2026-03-01T12:00:00.000Z');
const tick = () => new Date((clock += 60_000)).toISOString();

function serve(initial: Note[]): Store {
  const store: Store = { notes: [...initial], requests: [] };
  server.use(
    signedIn,
    http.get(apiUrl('/customers/:id'), () =>
      HttpResponse.json({
        data: customer({ id: GRACE_ID, firstName: 'Grace', lastName: 'Hopper' }),
      }),
    ),
    http.get(apiUrl('/customers/:id/contact-history'), () =>
      HttpResponse.json({ data: [], meta: { limit: 20, hasMore: false, nextCursor: null } }),
    ),
    http.get(apiUrl('/customers/:id/notes'), ({ request, params }) => {
      const query = new URL(request.url).searchParams;
      const list = store.notes
        .filter((n) => n.customerId === params.id)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      const start = Number(query.get('cursor') ?? 0);
      const limit = Number(query.get('limit') ?? 20);
      const hasMore = start + limit < list.length;
      return HttpResponse.json({
        data: list.slice(start, start + limit),
        meta: { limit, hasMore, nextCursor: hasMore ? String(start + limit) : null },
      });
    }),
    http.post(apiUrl('/customers/:id/notes'), async ({ request, params }) => {
      const body = (await request.json()) as CreateNoteRequest;
      store.requests.push({ method: 'POST', path: `/customers/${String(params.id)}/notes`, body });
      const at = tick();
      const created = note({
        customerId: String(params.id),
        content: body.content,
        createdAt: at,
        updatedAt: at,
      });
      store.notes.push(created);
      return HttpResponse.json({ data: created }, { status: 201 });
    }),
    http.patch(apiUrl('/notes/:id'), async ({ request, params }) => {
      const body = (await request.json()) as UpdateNoteRequest;
      store.requests.push({ method: 'PATCH', path: `/notes/${String(params.id)}`, body });
      const found = store.notes.find((n) => n.id === params.id)!;
      const at = tick();
      Object.assign(found, { content: body.content, updatedAt: at, editedAt: at });
      return HttpResponse.json({ data: found });
    }),
    http.delete(apiUrl('/notes/:id'), ({ params }) => {
      store.requests.push({ method: 'DELETE', path: `/notes/${String(params.id)}` });
      store.notes = store.notes.filter((n) => n.id !== params.id);
      return new HttpResponse(null, { status: 204 });
    }),
  );
  return store;
}

const notesSection = () => screen.findByRole('region', { name: /^Notes/ });
const composer = () => screen.getByRole('textbox', { name: 'New note about Grace Hopper' });
const cards = async () => within(await notesSection()).findAllByRole('article');
const notifications = () => screen.getByRole('region', { name: 'Notifications' });

beforeEach(() => {
  clock = Date.parse('2026-03-01T12:00:00.000Z');
});

describe('customer notes', () => {
  it('lists notes newest first, keeping line breaks, with their creation date', async () => {
    serve([
      note({ customerId: GRACE_ID, content: 'Older note', createdAt: '2026-01-02T09:00:00.000Z' }),
      note({
        customerId: GRACE_ID,
        content: 'Prefers calls after 2pm\nDecision maker: Sarah',
        createdAt: '2026-02-10T14:30:00.000Z',
      }),
    ]);
    renderApp(PROFILE);

    const [newest, older] = await cards();
    expect(newest).toHaveTextContent('Prefers calls after 2pm');
    // The text is rendered as typed, line break included.
    expect(within(newest!).getByText(/Decision maker: Sarah/).textContent).toBe(
      'Prefers calls after 2pm\nDecision maker: Sarah',
    );
    expect(older).toHaveTextContent('Older note');
    // Created 14:30 UTC = 14:30 in London (winter), shown in the account's time zone.
    const created = within(newest!).getByText(/10 Feb 2026|Feb 10, 2026/);
    expect(created).toHaveAttribute('datetime', '2026-02-10T14:30:00.000Z');
    expect(created.textContent).toMatch(/2:30|14:30/);
    expect(newest).not.toHaveTextContent('Edited');
  });

  it('shows that a note has been edited, and when', async () => {
    serve([
      note({
        customerId: GRACE_ID,
        content: 'Updated details',
        createdAt: '2026-01-02T09:00:00.000Z',
        updatedAt: '2026-01-03T10:00:00.000Z',
        editedAt: '2026-01-03T10:00:00.000Z',
      }),
    ]);
    renderApp(PROFILE);

    const [card] = await cards();
    const edited = within(card!).getByText(/^Edited /);
    expect(edited).toHaveAttribute('datetime', '2026-01-03T10:00:00.000Z');
    expect(edited).toHaveAttribute('title', expect.stringMatching(/2026/));
  });

  it('explains notes when there are none', async () => {
    serve([]);
    renderApp(PROFILE);
    expect(await within(await notesSection()).findByText('No notes yet')).toBeInTheDocument();
  });

  it('adds a multiline note, then clears the box and shows it at the top', async () => {
    const store = serve([note({ customerId: GRACE_ID, content: 'Existing' })]);
    const { user } = renderApp(PROFILE);
    await cards();

    await user.type(composer(), '  Budget: £5k{Enter}Renews in March  ');
    await user.click(screen.getByRole('button', { name: 'Add note' }));

    await waitFor(() => expect(notifications()).toHaveTextContent('Note added'));
    expect(store.requests).toContainEqual({
      method: 'POST',
      path: `/customers/${GRACE_ID}/notes`,
      body: { content: 'Budget: £5k\nRenews in March' },
    });
    expect(composer()).toHaveValue('');
    await waitFor(async () => expect((await cards())[0]).toHaveTextContent('Budget: £5k'));
    expect(await cards()).toHaveLength(2);
  });

  it('saves with Ctrl+Enter', async () => {
    const store = serve([]);
    const { user } = renderApp(PROFILE);
    await within(await notesSection()).findByText('No notes yet');

    await user.type(composer(), 'Quick one');
    await user.keyboard('{Control>}{Enter}{/Control}');

    await waitFor(() => expect(store.requests).toHaveLength(1));
    expect(store.requests[0]!.body).toEqual({ content: 'Quick one' });
  });

  it('saves once even if Ctrl+Enter is pressed twice in a row', async () => {
    const store = serve([]);
    const { user } = renderApp(PROFILE);
    await within(await notesSection()).findByText('No notes yet');

    await user.type(composer(), 'Only once');
    await user.keyboard('{Control>}{Enter}{Enter}{/Control}');

    await waitFor(() => expect(store.requests).toHaveLength(1));
    expect(await cards()).toHaveLength(1);
  });

  it('puts focus back on the Edit button after closing the editor', async () => {
    serve([note({ customerId: GRACE_ID, content: 'Keep me' })]);
    const { user } = renderApp(PROFILE);
    const [card] = await cards();

    await user.click(within(card!).getByRole('button', { name: /^Edit note from/ }));
    await user.keyboard('{Escape}');

    expect(
      within((await cards())[0]!).getByRole('button', { name: /^Edit note from/ }),
    ).toHaveFocus();
  });

  it("won't add an empty or over-long note", async () => {
    const store = serve([]);
    const { user } = renderApp(PROFILE);
    await within(await notesSection()).findByText('No notes yet');

    expect(screen.getByRole('button', { name: 'Add note' })).toBeDisabled();
    await user.type(composer(), '   ');
    await user.keyboard('{Control>}{Enter}{/Control}');
    expect(await screen.findByText('Write something first')).toBeInTheDocument();
    expect(composer()).toHaveAttribute('aria-invalid', 'true');

    await user.clear(composer());
    await user.click(composer());
    await user.paste('x'.repeat(10_005));
    expect(screen.getByText('10,005 / 10,000')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Add note' }));
    expect(await screen.findByText(/5 over/)).toBeInTheDocument();
    expect(store.requests).toEqual([]);
  });

  it('keeps the text and explains when saving fails', async () => {
    serve([]);
    server.use(
      http.post(apiUrl('/customers/:id/notes'), () =>
        apiError(429, 'TOO_MANY_REQUESTS', 'Too many requests, try again shortly'),
      ),
    );
    const { user } = renderApp(PROFILE);
    await within(await notesSection()).findByText('No notes yet');

    await user.type(composer(), 'Important');
    await user.click(screen.getByRole('button', { name: 'Add note' }));

    expect(await within(await notesSection()).findByRole('alert')).toHaveTextContent(
      'Too many requests',
    );
    expect(composer()).toHaveValue('Important');
  });

  it('edits a note, which is then marked as edited', async () => {
    const original = note({ customerId: GRACE_ID, content: 'First draft' });
    const store = serve([original]);
    const { user } = renderApp(PROFILE);
    const [card] = await cards();

    await user.click(within(card!).getByRole('button', { name: /^Edit note from/ }));
    const box = screen.getByRole('textbox', { name: 'Edit note' });
    expect(box).toHaveFocus();
    expect(box).toHaveValue('First draft');
    await user.clear(box);
    await user.type(box, 'Second draft{Enter}with more detail');
    await user.click(screen.getByRole('button', { name: 'Save' }));

    await waitFor(() => expect(notifications()).toHaveTextContent('Note updated'));
    expect(store.requests).toContainEqual({
      method: 'PATCH',
      path: `/notes/${original.id}`,
      body: { content: 'Second draft\nwith more detail' },
    });
    await waitFor(async () => expect((await cards())[0]).toHaveTextContent(/Edited /));
    expect((await cards())[0]).toHaveTextContent('Second draft');
    expect(screen.queryByRole('textbox', { name: 'Edit note' })).not.toBeInTheDocument();
  });

  it('cancels an edit with Escape, and saving unchanged text sends nothing', async () => {
    const store = serve([note({ customerId: GRACE_ID, content: 'Keep me' })]);
    const { user } = renderApp(PROFILE);
    const [card] = await cards();

    await user.click(within(card!).getByRole('button', { name: /^Edit note from/ }));
    await user.type(screen.getByRole('textbox', { name: 'Edit note' }), ' and change me');
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('textbox', { name: 'Edit note' })).not.toBeInTheDocument();
    expect((await cards())[0]).toHaveTextContent('Keep me');

    await user.click(within((await cards())[0]!).getByRole('button', { name: /^Edit note from/ }));
    await user.click(screen.getByRole('button', { name: 'Save' }));
    expect(screen.queryByRole('textbox', { name: 'Edit note' })).not.toBeInTheDocument();
    expect(store.requests).toEqual([]);
  });

  it('deletes a note after confirming', async () => {
    const doomed = note({ customerId: GRACE_ID, content: 'Outdated info' });
    const store = serve([doomed, note({ customerId: GRACE_ID, content: 'Still true' })]);
    const { user } = renderApp(PROFILE);
    await cards();

    const card = (await cards()).find((c) => c.textContent?.includes('Outdated info'))!;
    await user.click(within(card).getByRole('button', { name: /^Delete note from/ }));
    const dialog = screen.getByRole('alertdialog', { name: 'Delete this note?' });
    expect(dialog).toHaveTextContent("You can't undo this.");
    expect(within(dialog).getByRole('button', { name: 'Cancel' })).toHaveFocus();
    await user.click(within(dialog).getByRole('button', { name: 'Delete' }));

    await waitFor(() => expect(notifications()).toHaveTextContent('Note deleted'));
    expect(store.requests).toContainEqual({ method: 'DELETE', path: `/notes/${doomed.id}` });
    await waitFor(async () => expect(await cards()).toHaveLength(1));
    expect(screen.queryByText('Outdated info')).not.toBeInTheDocument();
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
  });

  it('loads older notes a page at a time', async () => {
    serve(
      Array.from({ length: 12 }, (_, i) =>
        note({
          customerId: GRACE_ID,
          content: `Note ${i + 1}`,
          createdAt: new Date(Date.UTC(2026, 0, i + 1)).toISOString(),
        }),
      ),
    );
    const { user } = renderApp(PROFILE);

    expect(await cards()).toHaveLength(10);
    expect((await cards())[0]).toHaveTextContent('Note 12');
    await user.click(screen.getByRole('button', { name: 'Show older notes' }));

    await waitFor(async () => expect(await cards()).toHaveLength(12));
    expect((await cards()).at(-1)).toHaveTextContent('Note 1');
    expect(screen.queryByRole('button', { name: 'Show older notes' })).not.toBeInTheDocument();
  });

  it('collapses a long note behind "Show more"', async () => {
    serve([note({ customerId: GRACE_ID, content: 'line\n'.repeat(12).trim() })]);
    const { user } = renderApp(PROFILE);
    const [card] = await cards();

    const toggle = within(card!).getByRole('button', { name: 'Show more' });
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    await user.click(toggle);
    expect(within(card!).getByRole('button', { name: 'Show less' })).toHaveAttribute(
      'aria-expanded',
      'true',
    );
  });

  it('shows an error with a retry when notes fail to load', async () => {
    serve([]);
    server.use(
      // A 4xx, so the query client doesn't retry it first.
      http.get(apiUrl('/customers/:id/notes'), () => apiError(403, 'FORBIDDEN', 'Not allowed')),
    );
    renderApp(PROFILE);

    const alert = await within(await notesSection()).findByRole('alert');
    expect(alert).toHaveTextContent("Couldn't load notes");
    expect(within(alert).getByRole('button', { name: 'Try again' })).toBeInTheDocument();
  });
});
