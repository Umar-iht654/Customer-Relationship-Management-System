import { type FormEvent, useEffect, useId, useRef, useState } from 'react';
import { getErrorMessage } from '../../api/errors.ts';
import type { Reminder } from '../../api/types.ts';
import { useToast } from '../../components/feedback/toast.ts';
import { Button } from '../../components/ui/Button.tsx';
import { Dialog } from '../../components/ui/Dialog.tsx';
import { FormField, Input } from '../../components/ui/fields.tsx';
import { cn } from '../../lib/cn.ts';
import { CustomerPicker } from './CustomerPicker.tsx';
import { type PickedCustomer, toPicked } from './pickedCustomer.ts';
import { useCreateReminder, useUpdateReminder } from './hooks.ts';
import {
  emptyReminder,
  type ReminderErrors,
  type ReminderField,
  type ReminderFormValues,
  TITLE_MAX,
  toCreateReminder,
  toUpdateReminder,
  validateReminder,
  valuesFromReminder,
} from './reminderForm.ts';
import { quickPicks } from './reminderTime.ts';

interface ReminderFormDialogProps {
  /** The account time zone: due dates are entered as its clock reads. */
  timeZone: string;
  /** The reminder to edit; omit to add one. */
  reminder?: Reminder;
  /** Adding from a customer's profile: the customer is fixed. Otherwise it's picked. */
  customer?: PickedCustomer;
  onClose: () => void;
}

/** Add or edit a follow-up reminder: what to do, for whom, and when. */
export function ReminderFormDialog({
  timeZone,
  reminder,
  customer,
  onClose,
}: ReminderFormDialogProps) {
  const isEdit = !!reminder;
  const formId = useId();
  const form = useRef<HTMLFormElement>(null);
  const titleField = useRef<HTMLInputElement>(null);
  const toast = useToast();
  const create = useCreateReminder();
  const update = useUpdateReminder();
  const saving = create.isPending || update.isPending;

  const [picked, setPicked] = useState<PickedCustomer | null>(
    customer ?? (reminder ? toPicked(reminder.customer) : null),
  );
  const [values, setValues] = useState<ReminderFormValues>(() =>
    reminder ? valuesFromReminder(reminder, timeZone) : emptyReminder(timeZone, customer?.id),
  );
  const [errors, setErrors] = useState<ReminderErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitCount, setSubmitCount] = useState(0);

  // After a submit that found problems, move focus to the first one.
  useEffect(() => {
    if (submitCount > 0) form.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
  }, [submitCount]);

  function set(name: ReminderField, value: string) {
    const next = { ...values, [name]: value };
    setValues(next);
    if (errors[name]) setErrors((e) => ({ ...e, [name]: validateReminder(next, timeZone)[name] }));
  }

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const found = validateReminder(values, timeZone);
    setErrors(found);
    setFormError(null);
    if (Object.keys(found).length > 0) {
      setSubmitCount((n) => n + 1);
      return;
    }
    const callbacks = {
      onSuccess: () => {
        toast({ title: isEdit ? 'Reminder updated' : 'Reminder added' });
        onClose();
      },
      onError: (error: unknown) => setFormError(getErrorMessage(error)),
    };
    if (reminder) {
      const changes = toUpdateReminder(values, reminder, timeZone);
      if (Object.keys(changes).length === 0) return onClose(); // nothing to save
      update.mutate({ id: reminder.id, changes }, callbacks);
    } else {
      create.mutate(
        { customerId: values.customerId, body: toCreateReminder(values, timeZone) },
        callbacks,
      );
    }
  }

  const picks = quickPicks(new Date(), timeZone);

  return (
    <Dialog
      title={isEdit ? 'Edit reminder' : 'Add reminder'}
      description={
        reminder
          ? `A follow-up with ${reminder.customer.firstName} ${reminder.customer.lastName}.`
          : customer
            ? `A follow-up with ${customer.name}.`
            : 'A follow-up with one of your customers.'
      }
      onClose={onClose}
      initialFocus={customer || isEdit ? titleField : undefined}
      footer={
        <>
          <Button variant="ghost" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button type="submit" form={formId} variant="primary" disabled={saving}>
            {saving ? 'Saving…' : isEdit ? 'Save changes' : 'Add reminder'}
          </Button>
        </>
      }
    >
      <form ref={form} id={formId} onSubmit={handleSubmit} noValidate className="space-y-5">
        {formError && (
          <p
            role="alert"
            className="rounded-lg border border-danger-line bg-danger-soft px-3 py-2 text-sm text-danger"
          >
            {formError}
          </p>
        )}

        {!customer && !isEdit && (
          <FormField label="Customer" required error={errors.customerId}>
            {(props) => (
              <CustomerPicker
                {...props}
                value={picked}
                onChange={(next) => {
                  setPicked(next);
                  set('customerId', next?.id ?? '');
                }}
              />
            )}
          </FormField>
        )}

        <FormField label="Follow up on" required error={errors.title}>
          {(props) => (
            <Input
              {...props}
              ref={titleField}
              value={values.title}
              onChange={(e) => set('title', e.target.value)}
              maxLength={TITLE_MAX}
              placeholder="e.g. Call about the quote"
            />
          )}
        </FormField>

        <FormField label="Due" required error={errors.due} hint={`Your time zone: ${timeZone}`}>
          {(props) => (
            <div className="space-y-2">
              <Input
                {...props}
                type="datetime-local"
                value={values.due}
                onChange={(e) => set('due', e.target.value)}
                className="sm:max-w-64"
              />
              <div role="group" aria-label="Quick due dates" className="flex flex-wrap gap-1.5">
                {picks.map((pick) => (
                  <button
                    key={pick.label}
                    type="button"
                    aria-pressed={values.due === pick.value}
                    onClick={() => set('due', pick.value)}
                    className={cn(
                      'h-7 rounded-md border px-2.5 text-xs font-medium transition-colors',
                      values.due === pick.value
                        ? 'border-accent-line bg-accent-soft text-accent-fg'
                        : 'border-line bg-surface text-fg-muted hover:border-line-strong hover:text-fg',
                    )}
                  >
                    {pick.label}
                  </button>
                ))}
              </div>
            </div>
          )}
        </FormField>
      </form>
    </Dialog>
  );
}
