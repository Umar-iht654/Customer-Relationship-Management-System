import { api, unwrap } from '../../api/client.ts';
import type { CreateNoteRequest, Note, UpdateNoteRequest } from '../../api/types.ts';

export const NOTES_PAGE_SIZE = 10;

export const noteKeys = {
  all: ['notes'] as const,
  lists: () => [...noteKeys.all, 'list'] as const,
  list: (customerId: string) => [...noteKeys.lists(), customerId] as const,
};

/** One page of a customer's notes, newest first. */
export function fetchNotesPage(
  customerId: string,
  cursor: string | undefined,
  signal?: AbortSignal,
) {
  return unwrap(
    api.GET('/customers/{customerId}/notes', {
      params: {
        path: { customerId },
        query: { limit: NOTES_PAGE_SIZE, ...(cursor && { cursor }) },
      },
      signal,
    }),
  );
}

export async function createNote(customerId: string, body: CreateNoteRequest): Promise<Note> {
  const { data } = await unwrap(
    api.POST('/customers/{customerId}/notes', { params: { path: { customerId } }, body }),
  );
  return data;
}

export async function updateNote(id: string, body: UpdateNoteRequest): Promise<Note> {
  const { data } = await unwrap(api.PATCH('/notes/{id}', { params: { path: { id } }, body }));
  return data;
}

/** Removes a note. The API has no way to bring it back. */
export async function deleteNote(id: string): Promise<void> {
  await unwrap(api.DELETE('/notes/{id}', { params: { path: { id } } }));
}
