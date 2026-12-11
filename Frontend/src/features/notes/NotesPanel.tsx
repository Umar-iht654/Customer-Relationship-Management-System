import { NotebookPen, Pencil, StickyNote, Trash2 } from 'lucide-react';
import { useEffect, useId, useRef, useState } from 'react';
import type { Note } from '../../api/types.ts';
import { ErrorState } from '../../components/feedback/ErrorState.tsx';
import { Button, IconButton } from '../../components/ui/Button.tsx';
import { Skeleton } from '../../components/ui/Skeleton.tsx';
import { cn } from '../../lib/cn.ts';
import { formatDateTime, formatRelativeTime } from '../../lib/format.ts';
import { stagger } from '../../lib/motion.ts';
import { DeleteNoteDialog } from './DeleteNoteDialog.tsx';
import { useCreateNote, useNotes, useUpdateNote } from './hooks.ts';
import { NoteEditor } from './NoteEditor.tsx';
import { isNoteChanged } from './noteForm.ts';

/** Notes longer than this start collapsed, with "Show more". */
const LONG_NOTE_LINES = 6;
const LONG_NOTE_CHARS = 420;

interface NotesPanelProps {
  customerId: string;
  customerName: string;
  timeZone: string;
}

/**
 * A customer's notes: standing information about them (preferences, who decides, account
 * details), kept apart from the contact history of individual interactions. Newest first.
 */
export function NotesPanel({ customerId, customerName, timeZone }: NotesPanelProps) {
  const titleId = useId();
  const notes = useNotes(customerId);
  const create = useCreateNote(customerId);
  const [editingId, setEditingId] = useState<string | null>(null);
  // The note whose editor just closed: its Edit button gets focus back.
  const [returnFocusTo, setReturnFocusTo] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<Note | null>(null);
  const items = notes.data?.pages.flatMap((page) => page.data) ?? [];

  return (
    <section aria-labelledby={titleId}>
      <h2
        id={titleId}
        className="mb-2.5 flex items-center gap-2 text-xs font-semibold tracking-wide text-fg-subtle uppercase"
      >
        Notes
        {items.length > 0 && (
          <span className="rounded-full bg-surface-muted px-1.5 text-2xs font-medium text-fg-muted tabular-nums">
            {notes.hasNextPage ? `${items.length}+` : items.length}
          </span>
        )}
      </h2>

      <NoteEditor
        label={`New note about ${customerName}`}
        placeholder={`Add a note about ${customerName}…`}
        submitLabel="Add note"
        pending={create.isPending}
        serverError={create.error}
        onSubmit={(content) => create.mutateAsync(content)}
      />

      <div className="mt-4">
        {notes.isPending ? (
          <div className="space-y-2" aria-hidden>
            <Skeleton className="h-20 rounded-lg" />
            <Skeleton className="h-14 rounded-lg" />
          </div>
        ) : notes.isError ? (
          <ErrorState
            error={notes.error}
            title="Couldn't load notes"
            onRetry={() => void notes.refetch()}
          />
        ) : items.length === 0 ? (
          <div className="flex flex-col items-center rounded-lg border border-dashed border-line-strong px-4 py-6 text-center">
            <StickyNote aria-hidden className="size-4 text-fg-subtle" />
            <p className="mt-2 text-sm font-medium text-fg">No notes yet</p>
            <p className="mt-0.5 text-xs text-fg-muted">
              Keep things worth remembering here: preferences, key contacts, account details.
            </p>
          </div>
        ) : (
          <>
            <ul className="space-y-2" aria-busy={notes.isFetching}>
              {items.map((note, index) => (
                <li key={note.id} style={stagger(index)} className="animate-rise-in">
                  {editingId === note.id ? (
                    <EditNote
                      note={note}
                      onDone={() => {
                        setEditingId(null);
                        setReturnFocusTo(note.id);
                      }}
                    />
                  ) : (
                    <NoteCard
                      note={note}
                      timeZone={timeZone}
                      focusEdit={returnFocusTo === note.id}
                      onEdit={() => setEditingId(note.id)}
                      onDelete={() => setDeleting(note)}
                    />
                  )}
                </li>
              ))}
            </ul>
            {notes.hasNextPage && (
              <Button
                size="sm"
                variant="ghost"
                className="mt-2 w-full"
                onClick={() => void notes.fetchNextPage()}
                disabled={notes.isFetchingNextPage}
              >
                {notes.isFetchingNextPage ? 'Loading…' : 'Show older notes'}
              </Button>
            )}
          </>
        )}
      </div>

      {deleting && (
        <DeleteNoteDialog note={deleting} timeZone={timeZone} onClose={() => setDeleting(null)} />
      )}
    </section>
  );
}

function NoteCard({
  note,
  timeZone,
  focusEdit,
  onEdit,
  onDelete,
}: {
  note: Note;
  timeZone: string;
  /** Focus the Edit button on mount (the note's editor has just closed). */
  focusEdit: boolean;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const editButton = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (focusEdit) editButton.current?.focus();
  }, [focusEdit]);
  const long =
    note.content.length > LONG_NOTE_CHARS || note.content.split('\n').length > LONG_NOTE_LINES;
  const [expanded, setExpanded] = useState(false);
  const created = formatDateTime(note.createdAt, timeZone);

  return (
    <article
      aria-label={`Note from ${created}`}
      className="group rounded-lg border border-line bg-surface px-3 py-2.5 shadow-xs transition-colors hover:border-line-strong"
    >
      <p
        className={cn(
          'text-sm leading-relaxed break-words whitespace-pre-wrap text-fg',
          long && !expanded && 'line-clamp-6',
        )}
      >
        {note.content}
      </p>
      {long && (
        <button
          type="button"
          onClick={() => setExpanded((e) => !e)}
          aria-expanded={expanded}
          className="mt-1 text-xs font-medium text-accent-fg hover:underline hover:underline-offset-2"
        >
          {expanded ? 'Show less' : 'Show more'}
        </button>
      )}
      <div className="mt-2 flex items-center justify-between gap-2">
        <p className="flex min-w-0 flex-wrap items-center gap-x-1.5 text-xs text-fg-subtle">
          <time dateTime={note.createdAt}>{created}</time>
          {note.editedAt && (
            <>
              <span aria-hidden>·</span>
              <span className="inline-flex items-center gap-1">
                <NotebookPen aria-hidden className="size-3" />
                <time dateTime={note.editedAt} title={formatDateTime(note.editedAt, timeZone)}>
                  Edited {formatRelativeTime(note.editedAt)}
                </time>
              </span>
            </>
          )}
        </p>
        <div className="-my-1 -mr-1.5 flex shrink-0 gap-0.5 transition-opacity [@media(hover:hover)]:opacity-0 [@media(hover:hover)]:group-focus-within:opacity-100 [@media(hover:hover)]:group-hover:opacity-100">
          <IconButton
            ref={editButton}
            size="sm"
            label={`Edit note from ${created}`}
            onClick={onEdit}
          >
            <Pencil aria-hidden className="size-3.5" />
          </IconButton>
          <IconButton
            size="sm"
            tone="danger"
            label={`Delete note from ${created}`}
            onClick={onDelete}
          >
            <Trash2 aria-hidden className="size-3.5" />
          </IconButton>
        </div>
      </div>
    </article>
  );
}

function EditNote({ note, onDone }: { note: Note; onDone: () => void }) {
  const update = useUpdateNote();
  return (
    <NoteEditor
      label="Edit note"
      initialValue={note.content}
      submitLabel="Save"
      pending={update.isPending}
      serverError={update.error}
      autoFocus
      onCancel={onDone}
      onSubmit={async (content) => {
        // Nothing changed: just close, rather than sending a no-op edit.
        if (isNoteChanged(note.content, content)) await update.mutateAsync({ note, content });
        onDone();
      }}
    />
  );
}
