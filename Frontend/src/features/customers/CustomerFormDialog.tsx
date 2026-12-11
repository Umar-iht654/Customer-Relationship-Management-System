import { AlertTriangle } from 'lucide-react';
import { type ChangeEvent, type FormEvent, useEffect, useId, useRef, useState } from 'react';
import { getErrorMessage } from '../../api/errors.ts';
import type { Customer } from '../../api/types.ts';
import { useToast } from '../../components/feedback/toast.ts';
import { Button } from '../../components/ui/Button.tsx';
import { Dialog } from '../../components/ui/Dialog.tsx';
import { FormField, Input, Select } from '../../components/ui/fields.tsx';
import {
  type CustomerFormValues,
  EMPTY_VALUES,
  errorsFromApi,
  type FieldErrors,
  type FieldName,
  LIMITS,
  normalizeEmail,
  toCreateRequest,
  toUpdateRequest,
  validate,
  validateField,
  valuesFromCustomer,
} from './customerForm.ts';
import { useCreateCustomer, useDuplicateEmailCheck, useUpdateCustomer } from './hooks.ts';
import { isSource, isStatus, SOURCE_LABELS, SOURCES, STATUS_LABELS, STATUSES } from './labels.ts';
import { describeWarnings } from './warnings.ts';

interface CustomerFormDialogProps {
  /** The customer to edit; omit to add a new one. */
  customer?: Customer;
  onClose: () => void;
}

export function CustomerFormDialog({ customer, onClose }: CustomerFormDialogProps) {
  const isEdit = !!customer;
  const formId = useId();
  const form = useRef<HTMLFormElement>(null);
  const firstField = useRef<HTMLInputElement>(null);
  const toast = useToast();
  const create = useCreateCustomer();
  const update = useUpdateCustomer();
  const saving = create.isPending || update.isPending;

  const [values, setValues] = useState<CustomerFormValues>(() =>
    customer ? valuesFromCustomer(customer) : EMPTY_VALUES,
  );
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitCount, setSubmitCount] = useState(0);
  // Fields the user has typed in: only these are checked on blur (before any submit), so
  // tabbing past an empty field doesn't flag it straight away.
  const [edited, setEdited] = useState<ReadonlySet<FieldName>>(() => new Set());
  // Fields whose error came from the API: kept on blur until the user changes the field.
  const [serverErrorFields, setServerErrorFields] = useState<ReadonlySet<FieldName>>(
    () => new Set(),
  );

  // After a submit that found problems, move focus to the first one.
  useEffect(() => {
    if (submitCount > 0) form.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
  }, [submitCount]);

  // Heads-up when another customer already uses this email (only for a new or changed email,
  // like the API's own warning).
  const emailChanged =
    !customer || normalizeEmail(values.email) !== normalizeEmail(customer.email ?? '');
  const emailMatches = useDuplicateEmailCheck(
    emailChanged && !errors.email ? values.email : '',
    customer?.id,
  );

  function setValue(name: FieldName, value: string) {
    setValues((current) => ({ ...current, [name]: value }));
    if (!edited.has(name)) setEdited((current) => new Set(current).add(name));
    if (serverErrorFields.has(name)) {
      setServerErrorFields((current) => new Set([...current].filter((f) => f !== name)));
    }
    // Once a field shows an error, re-check it as the user fixes it.
    if (errors[name]) setErrors((current) => ({ ...current, [name]: validateField(name, value) }));
  }

  function checkField(name: FieldName) {
    if (!edited.has(name) && submitCount === 0) return;
    if (serverErrorFields.has(name)) return; // the API's verdict stands until the field changes
    setErrors((current) => ({ ...current, [name]: validateField(name, values[name]) }));
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);
    const found = validate(values);
    setErrors(found);
    if (Object.keys(found).length > 0) {
      setSubmitCount((n) => n + 1);
      return;
    }

    const onError = (error: unknown) => {
      const fieldErrors = errorsFromApi(error);
      if (Object.keys(fieldErrors).length > 0) {
        setErrors(fieldErrors);
        setServerErrorFields(new Set(Object.keys(fieldErrors) as FieldName[]));
        setSubmitCount((n) => n + 1);
      } else {
        setFormError(getErrorMessage(error));
      }
    };
    const onSuccess = ({
      customer: saved,
      warnings,
    }: Awaited<ReturnType<typeof create.mutateAsync>>) => {
      const name = `${saved.firstName} ${saved.lastName}`;
      toast({ title: isEdit ? `${name} updated` : `${name} added` });
      const warning = describeWarnings(warnings);
      if (warning) toast({ tone: 'warning', title: 'Duplicate email', description: warning });
      onClose();
    };

    if (!customer) {
      create.mutate(toCreateRequest(values), { onSuccess, onError });
      return;
    }
    const changes = toUpdateRequest(values, customer);
    if (!changes) {
      onClose(); // nothing to save
      return;
    }
    update.mutate({ id: customer.id, changes }, { onSuccess, onError });
  }

  const text = (name: Exclude<FieldName, 'status' | 'source'>) => ({
    value: values[name],
    onChange: (e: ChangeEvent<HTMLInputElement>) => setValue(name, e.target.value),
    onBlur: () => checkField(name),
  });

  return (
    <Dialog
      size="lg"
      title={isEdit ? 'Edit customer' : 'Add customer'}
      description={
        isEdit
          ? `Update ${customer.firstName} ${customer.lastName}'s details.`
          : 'Add someone to your pipeline. Only their name is required.'
      }
      onClose={onClose}
      initialFocus={firstField}
      footer={
        <>
          <Button variant="ghost" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button type="submit" form={formId} variant="primary" disabled={saving}>
            {saving ? 'Saving…' : isEdit ? 'Save changes' : 'Add customer'}
          </Button>
        </>
      }
    >
      <form ref={form} id={formId} onSubmit={handleSubmit} noValidate className="space-y-5">
        {formError && (
          <p
            role="alert"
            className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700"
          >
            {formError}
          </p>
        )}

        <div className="grid gap-5 sm:grid-cols-2">
          <FormField label="First name" required error={errors.firstName}>
            {(props) => (
              <Input
                {...props}
                {...text('firstName')}
                ref={firstField}
                autoComplete="off"
                maxLength={LIMITS.name}
              />
            )}
          </FormField>
          <FormField label="Last name" required error={errors.lastName}>
            {(props) => (
              <Input {...props} {...text('lastName')} autoComplete="off" maxLength={LIMITS.name} />
            )}
          </FormField>

          <FormField
            label="Email"
            error={errors.email}
            hint={emailMatches.length > 0 && <DuplicateEmailNotice matches={emailMatches} />}
          >
            {(props) => (
              <Input
                {...props}
                {...text('email')}
                type="email"
                inputMode="email"
                autoComplete="off"
                maxLength={LIMITS.email}
              />
            )}
          </FormField>
          <FormField label="Phone" error={errors.phone}>
            {(props) => (
              <Input
                {...props}
                {...text('phone')}
                type="tel"
                inputMode="tel"
                autoComplete="off"
                maxLength={LIMITS.phone}
                placeholder="+44 7700 900123"
              />
            )}
          </FormField>
        </div>

        <FormField label="Company" error={errors.company}>
          {(props) => (
            <Input {...props} {...text('company')} autoComplete="off" maxLength={LIMITS.company} />
          )}
        </FormField>

        <div className="grid gap-5 sm:grid-cols-2">
          <FormField label="Stage" required>
            {(props) => (
              <Select
                {...props}
                value={values.status}
                onChange={(e) => isStatus(e.target.value) && setValue('status', e.target.value)}
              >
                {STATUSES.map((status) => (
                  <option key={status} value={status}>
                    {STATUS_LABELS[status]}
                  </option>
                ))}
              </Select>
            )}
          </FormField>
          <FormField label="Source" required>
            {(props) => (
              <Select
                {...props}
                value={values.source}
                onChange={(e) => isSource(e.target.value) && setValue('source', e.target.value)}
              >
                {SOURCES.map((source) => (
                  <option key={source} value={source}>
                    {SOURCE_LABELS[source]}
                  </option>
                ))}
              </Select>
            )}
          </FormField>
        </div>
      </form>
    </Dialog>
  );
}

/** Duplicates are allowed (people share inboxes), so this warns rather than blocks. */
function DuplicateEmailNotice({ matches }: { matches: Customer[] }) {
  const names = matches.map((c) => `${c.firstName} ${c.lastName}`).join(', ');
  return (
    <p
      role="status"
      className="flex items-start gap-1.5 rounded-lg bg-amber-50 px-2.5 py-2 text-amber-800 ring-1 ring-amber-600/20 ring-inset"
    >
      <AlertTriangle aria-hidden className="mt-0.5 size-3.5 shrink-0" />
      <span>Already used by {names}. You can still save if they share this email.</span>
    </p>
  );
}
