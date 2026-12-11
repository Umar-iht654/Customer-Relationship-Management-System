import { Trash2 } from 'lucide-react';
import { useRef } from 'react';
import { getErrorMessage } from '../../api/errors.ts';
import type { Note } from '../../api/types.ts';
import { Button } from '../../components/ui/Button.tsx';
import { Dialog } from '../../components/ui/Dialog.tsx';
import { formatDateTime } from '../../lib/format.ts';
import { useDeleteNote } from './hooks.ts';

/** Confirms deleting a note. There's no trash for notes, so it says it can't be undone. */
export function DeleteNoteDialog({
  note,
  timeZone,
  onClose,
}: {
  note: Note;
  timeZone: string;
  onClose: () => void;
}) {
  const cancel = useRef<HTMLButtonElement>(null);
  const remove = useDeleteNote();

  return (
    <Dialog
      role="alertdialog"
      title="Delete this note?"
      description="It will be removed from this customer's profile. You can't undo this."
      onClose={onClose}
      initialFocus={cancel}
      footer={
        <>
          <Button ref={cancel} variant="ghost" onClick={onClose} disabled={remove.isPending}>
            Cancel
          </Button>
          <Button
            variant="danger"
            disabled={remove.isPending}
            onClick={() => remove.mutate(note, { onSuccess: onClose })}
          >
            <Trash2 aria-hidden className="size-4" />
            {remove.isPending ? 'Deleting…' : 'Delete'}
          </Button>
        </>
      }
    >
      {remove.isError ? (
        <p
          role="alert"
          className="rounded-lg border border-danger-line bg-danger-soft px-3 py-2 text-sm text-danger"
        >
          {getErrorMessage(remove.error)}
        </p>
      ) : (
        <div className="rounded-lg bg-surface-subtle px-3 py-2.5 text-sm">
          <p className="text-xs text-fg-muted">{formatDateTime(note.createdAt, timeZone)}</p>
          <p className="mt-0.5 line-clamp-3 whitespace-pre-line text-fg">{note.content}</p>
        </div>
      )}
    </Dialog>
  );
}
