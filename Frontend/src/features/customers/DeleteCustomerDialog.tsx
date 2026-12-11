import { Trash2 } from 'lucide-react';
import { useRef } from 'react';
import { getErrorMessage } from '../../api/errors.ts';
import type { Customer } from '../../api/types.ts';
import { useToast } from '../../components/feedback/toast.ts';
import { Button } from '../../components/ui/Button.tsx';
import { Dialog } from '../../components/ui/Dialog.tsx';
import { useDeleteCustomer } from './hooks.ts';
import { useRestoreWithFeedback } from './useRestoreWithFeedback.ts';

/**
 * Confirms moving a customer to the trash. Nothing is destroyed (it's a soft delete), so
 * the success notification offers an immediate Undo.
 */
export function DeleteCustomerDialog({
  customer,
  onClose,
  onDeleted,
}: {
  customer: Customer;
  onClose: () => void;
  /** Called once they're in the trash, e.g. to leave their profile page. */
  onDeleted?: () => void;
}) {
  const cancel = useRef<HTMLButtonElement>(null);
  const remove = useDeleteCustomer();
  const { restore } = useRestoreWithFeedback();
  const toast = useToast();
  const name = `${customer.firstName} ${customer.lastName}`;

  function confirm() {
    remove.mutate(customer, {
      onSuccess: () => {
        toast({
          title: `${name} moved to the trash`,
          action: { label: 'Undo', onClick: () => restore(customer) },
        });
        onClose();
        onDeleted?.();
      },
    });
  }

  return (
    <Dialog
      role="alertdialog"
      title={`Move ${name} to the trash?`}
      description="They'll be hidden from your customer list and dashboard, along with their contact history. Nothing is deleted: you can restore them from the trash at any time."
      onClose={onClose}
      initialFocus={cancel} // the safe choice gets focus
      footer={
        <>
          <Button ref={cancel} variant="ghost" onClick={onClose} disabled={remove.isPending}>
            Cancel
          </Button>
          <Button variant="danger" onClick={confirm} disabled={remove.isPending}>
            <Trash2 aria-hidden className="size-4" />
            {remove.isPending ? 'Moving…' : 'Move to trash'}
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
        <p className="text-sm text-fg-muted">
          {[customer.company, customer.email].filter(Boolean).join(' · ') || 'No contact details'}
        </p>
      )}
    </Dialog>
  );
}
