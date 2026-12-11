import { type FormEvent, useEffect, useId, useRef, useState } from 'react';
import { getErrorMessage } from '../../api/errors.ts';
import type { ContactHistoryEntry } from '../../api/types.ts';
import { useToast } from '../../components/feedback/toast.ts';
import { Button } from '../../components/ui/Button.tsx';
import { Dialog } from '../../components/ui/Dialog.tsx';
import { FormField, Input, Textarea } from '../../components/ui/fields.tsx';
import { cn } from '../../lib/cn.ts';
import { toZonedInput } from '../../lib/timezone.ts';
import { useRecordInteraction, useUpdateInteraction } from './hooks.ts';
import {
  emptyInteraction,
  INTERACTION_LIMITS,
  type InteractionErrors,
  type InteractionFormValues,
  toCreateInteraction,
  toUpdateInteraction,
  validateInteraction,
  valuesFromEntry,
} from './interactionForm.ts';
import { CONTACT_TYPE_KEYS, CONTACT_TYPES, contactTypeNoun } from './labels.ts';

interface InteractionFormDialogProps {
  customerId: string;
  customerName: string;
  /** The account time zone: dates are entered and shown as its clock reads. */
  timeZone: string;
  /** The interaction to edit; omit to record a new one. */
  entry?: ContactHistoryEntry;
  onClose: () => void;
}

export function InteractionFormDialog({
  customerId,
  customerName,
  timeZone,
  entry,
  onClose,
}: InteractionFormDialogProps) {
  const isEdit = !!entry;
  const formId = useId();
  const form = useRef<HTMLFormElement>(null);
  const summaryField = useRef<HTMLTextAreaElement>(null);
  const toast = useToast();
  const record = useRecordInteraction(customerId);
  const update = useUpdateInteraction();
  const saving = record.isPending || update.isPending;

  const [values, setValues] = useState<InteractionFormValues>(() =>
    entry ? valuesFromEntry(entry, timeZone) : emptyInteraction(timeZone),
  );
  const [errors, setErrors] = useState<InteractionErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitCount, setSubmitCount] = useState(0);

  useEffect(() => {
    if (submitCount > 0) form.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
  }, [submitCount]);

  function set<K extends keyof InteractionFormValues>(name: K, value: InteractionFormValues[K]) {
    const next = { ...values, [name]: value };
    setValues(next);
    // Once a field shows an error, re-check it as the user fixes it.
    if (errors[name])
      setErrors((current) => ({ ...current, [name]: validateInteraction(next, timeZone)[name] }));
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);
    const found = validateInteraction(values, timeZone);
    setErrors(found);
    if (Object.keys(found).length > 0) {
      setSubmitCount((n) => n + 1);
      return;
    }
    const noun = contactTypeNoun(values.type);
    const callbacks = {
      onSuccess: () => {
        toast({ title: isEdit ? `${noun} updated` : `${noun} with ${customerName} recorded` });
        onClose();
      },
      onError: (error: unknown) => setFormError(getErrorMessage(error)),
    };
    if (!entry) {
      record.mutate(toCreateInteraction(values, timeZone), callbacks);
      return;
    }
    const changes = toUpdateInteraction(values, entry, timeZone);
    if (!changes) return onClose();
    update.mutate({ id: entry.id, changes }, callbacks);
  }

  const summaryLength = values.summary.trim().length;

  return (
    <Dialog
      title={isEdit ? 'Edit interaction' : 'Record interaction'}
      description={`With ${customerName}`}
      onClose={onClose}
      initialFocus={summaryField}
      size="lg"
      footer={
        <>
          <Button variant="ghost" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button type="submit" form={formId} variant="primary" disabled={saving}>
            {saving ? 'Saving…' : isEdit ? 'Save changes' : 'Record interaction'}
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

        <fieldset>
          <legend className="text-sm font-medium text-fg">Type</legend>
          <div className="mt-1.5 flex flex-wrap gap-2">
            {CONTACT_TYPE_KEYS.map((type) => {
              const { label, icon: Icon } = CONTACT_TYPES[type];
              const checked = values.type === type;
              return (
                <label
                  key={type}
                  className={cn(
                    'flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 text-sm font-medium transition-colors has-[:focus-visible]:ring-3 has-[:focus-visible]:ring-accent/30',
                    checked
                      ? 'border-accent-line bg-accent-soft text-accent-fg'
                      : 'border-line bg-surface text-fg-muted hover:border-line-strong hover:text-fg',
                  )}
                >
                  <input
                    type="radio"
                    name={`${formId}-type`}
                    value={type}
                    checked={checked}
                    onChange={() => set('type', type)}
                    className="sr-only"
                  />
                  <Icon aria-hidden className="size-4" />
                  {label}
                </label>
              );
            })}
          </div>
        </fieldset>

        <FormField label="When" required error={errors.date} hint={`Your time zone: ${timeZone}`}>
          {(props) => (
            <Input
              {...props}
              type="datetime-local"
              value={values.date}
              max={toZonedInput(new Date(), timeZone)}
              onChange={(e) => set('date', e.target.value)}
              className="sm:max-w-64"
            />
          )}
        </FormField>

        <FormField
          label="Summary"
          required
          error={errors.summary}
          hint={`${summaryLength} / ${INTERACTION_LIMITS.summary}`}
        >
          {(props) => (
            <Textarea
              {...props}
              ref={summaryField}
              value={values.summary}
              onChange={(e) => set('summary', e.target.value)}
              maxLength={INTERACTION_LIMITS.summary}
              rows={4}
              placeholder="What was discussed?"
            />
          )}
        </FormField>

        <FormField label="Outcome" error={errors.outcome}>
          {(props) => (
            <Input
              {...props}
              value={values.outcome}
              onChange={(e) => set('outcome', e.target.value)}
              maxLength={INTERACTION_LIMITS.outcome}
              placeholder="e.g. Sending a quote on Friday"
            />
          )}
        </FormField>
      </form>
    </Dialog>
  );
}
