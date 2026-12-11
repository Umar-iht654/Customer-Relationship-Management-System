import { Trash2 } from 'lucide-react';
import { useRef } from 'react';
import { getErrorMessage } from '../../api/errors.ts';
import type { ContactHistoryEntry } from '../../api/types.ts';
import { useToast } from '../../components/feedback/toast.ts';
import { Button } from '../../components/ui/Button.tsx';
import { Dialog } from '../../components/ui/Dialog.tsx';
import { formatDateTime } from '../../lib/format.ts';
import { useDeleteInteraction } from './hooks.ts';
import { contactTypeNoun } from './labels.ts';

/**
 * Confirms deleting an interaction. Unlike customers there's no trash to restore from, so
 * the confirmation says plainly that it can't be undone.
 */
export function DeleteInteractionDialog({
  entry,
  timeZone,
  onClose,
}: {
  entry: ContactHistoryEntry;
  timeZone: string;
  onClose: () => void;
}) {
  const cancel = useRef<HTMLButtonElement>(null);
  const remove = useDeleteInteraction();
  const toast = useToast();
  const noun = contactTypeNoun(entry.type).toLowerCase();

  return (
    <Dialog
      role="alertdialog"
      title={`Delete this ${noun}?`}
      description="It will be removed from the timeline and the dashboard. You can't undo this."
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
            onClick={() =>
              remove.mutate(entry, {
                onSuccess: () => {
                  toast({ title: `${contactTypeNoun(entry.type)} deleted` });
                  onClose();
                },
              })
            }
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
          <p className="text-xs text-fg-muted">{formatDateTime(entry.contactDate, timeZone)}</p>
          <p className="mt-0.5 line-clamp-3 text-fg">{entry.summary}</p>
        </div>
      )}
    </Dialog>
  );
}
