import { Trash2 } from 'lucide-react';
import { useRef } from 'react';
import { getErrorMessage } from '../../api/errors.ts';
import type { Reminder } from '../../api/types.ts';
import { Button } from '../../components/ui/Button.tsx';
import { Dialog } from '../../components/ui/Dialog.tsx';
import { formatDateTime } from '../../lib/format.ts';
import { useDeleteReminder } from './hooks.ts';

/**
 * Confirms deleting a reminder. There's no trash for reminders, so it says it can't be
 * undone, and points to completing it instead when that's what was meant.
 */
export function DeleteReminderDialog({
  reminder,
  timeZone,
  onClose,
}: {
  reminder: Reminder;
  timeZone: string;
  onClose: () => void;
}) {
  const cancel = useRef<HTMLButtonElement>(null);
  const remove = useDeleteReminder();

  return (
    <Dialog
      role="alertdialog"
      title="Delete this reminder?"
      description={
        reminder.completed
          ? "It will be removed for good. You can't undo this."
          : "It will be removed for good. You can't undo this. If you've done it, mark it complete instead."
      }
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
            onClick={() => remove.mutate(reminder, { onSuccess: onClose })}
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
          <p className="text-xs text-fg-muted">
            {reminder.customer.firstName} {reminder.customer.lastName} · due{' '}
            {formatDateTime(reminder.dueDate, timeZone)}
          </p>
          <p className="mt-0.5 line-clamp-2 text-fg">{reminder.title}</p>
        </div>
      )}
    </Dialog>
  );
}
