import { useInfiniteQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import type { Note } from '../../api/types.ts';
import { useToast } from '../../components/feedback/toast.ts';
import { createNote, deleteNote, fetchNotesPage, noteKeys, updateNote } from './api.ts';

/** A customer's notes, newest first, a page at a time (`fetchNextPage` while `hasNextPage`). */
export function useNotes(customerId: string) {
  return useInfiniteQuery({
    queryKey: noteKeys.list(customerId),
    queryFn: ({ pageParam, signal }) => fetchNotesPage(customerId, pageParam, signal),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (lastPage) =>
      lastPage.meta.hasMore ? (lastPage.meta.nextCursor ?? undefined) : undefined,
  });
}

// Notes only affect their own customer's list (not the dashboard or the customer record),
// so a change refetches just that list. Feedback lives in the mutations' own callbacks, so
// it still shows if the component that started the change has gone (e.g. a closed dialog).

export function useCreateNote(customerId: string) {
  const queryClient = useQueryClient();
  const toast = useToast();
  return useMutation({
    mutationFn: (content: string) => createNote(customerId, { content }),
    onSuccess: async () => {
      toast({ title: 'Note added' });
      await queryClient.invalidateQueries({ queryKey: noteKeys.list(customerId) });
    },
  });
}

export function useUpdateNote() {
  const queryClient = useQueryClient();
  const toast = useToast();
  return useMutation({
    mutationFn: ({ note, content }: { note: Note; content: string }) =>
      updateNote(note.id, { content }),
    onSuccess: async (_saved, { note }) => {
      toast({ title: 'Note updated' });
      await queryClient.invalidateQueries({ queryKey: noteKeys.list(note.customerId) });
    },
  });
}

export function useDeleteNote() {
  const queryClient = useQueryClient();
  const toast = useToast();
  return useMutation({
    mutationFn: (note: Note) => deleteNote(note.id),
    onSuccess: async (_result, note) => {
      toast({ title: 'Note deleted' });
      await queryClient.invalidateQueries({ queryKey: noteKeys.list(note.customerId) });
    },
  });
}
