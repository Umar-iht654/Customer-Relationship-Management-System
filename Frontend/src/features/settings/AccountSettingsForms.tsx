import { KeyRound, LocateFixed } from 'lucide-react';
import { type FormEvent, useMemo, useRef, useState } from 'react';
import { getErrorMessage } from '../../api/errors.ts';
import type { User } from '../../api/types.ts';
import { useToast } from '../../components/feedback/toast.ts';
import { Avatar } from '../../components/ui/Avatar.tsx';
import { Button } from '../../components/ui/Button.tsx';
import { Card } from '../../components/ui/Card.tsx';
import { FormField, Input, PasswordInput, Select } from '../../components/ui/fields.tsx';
import { formatDate } from '../../lib/format.ts';
import { detectTimeZone, PASSWORD_MIN_LENGTH } from '../auth/registerForm.ts';
import {
  EMPTY_PASSWORDS,
  type PasswordErrors,
  type PasswordField,
  type PasswordValues,
  PROFILE_LIMITS,
  profileChanges,
  type ProfileErrors,
  type ProfileField,
  profileErrorsFromApi,
  profileFromUser,
  type ProfileValues,
  passwordErrorsFromApi,
  timeZoneGroups,
  toChangePassword,
  validatePasswords,
  validateProfile,
} from './accountForms.ts';
import { useChangePassword, useUpdateProfile } from './hooks.ts';

const formError = (message: string) => (
  <p
    role="alert"
    className="rounded-lg border border-danger-line bg-danger-soft px-3 py-2 text-sm text-danger"
  >
    {message}
  </p>
);

/** Name, business name and time zone, editable; email shown but fixed. */
export function ProfileForm({ user }: { user: User }) {
  const toast = useToast();
  const update = useUpdateProfile();
  const groups = useMemo(() => timeZoneGroups(), []);
  const zones = useMemo(() => groups.flatMap((g) => g.zones.map((z) => z.value)), [groups]);
  const deviceZone = useMemo(() => detectTimeZone(), []);
  const form = useRef<HTMLFormElement>(null);

  const [values, setValues] = useState<ProfileValues>(() => profileFromUser(user));
  const [errors, setErrors] = useState<ProfileErrors>({});
  const [problem, setProblem] = useState<string | null>(null);
  // Follow changes saved elsewhere (another tab, or this form's own save).
  const [lastUser, setLastUser] = useState(user);
  if (user !== lastUser) {
    setLastUser(user);
    setValues(profileFromUser(user));
  }

  const changes = profileChanges(values, user);
  const dirty = Object.keys(changes).length > 0;

  function set(field: ProfileField, value: string) {
    const next = { ...values, [field]: value };
    setValues(next);
    if (errors[field]) setErrors((e) => ({ ...e, [field]: validateProfile(next, zones)[field] }));
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    const found = validateProfile(values, zones);
    setErrors(found);
    setProblem(null);
    if (Object.keys(found).length > 0) {
      requestAnimationFrame(() =>
        form.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus(),
      );
      return;
    }
    if (!dirty) return;
    update.mutate(changes, {
      onSuccess: () =>
        toast({
          title: 'Profile saved',
          description: changes.timezone
            ? `Dates and the dashboard now use ${changes.timezone}.`
            : undefined,
        }),
      onError: (error) => {
        const fields = profileErrorsFromApi(error);
        setErrors(fields);
        if (Object.keys(fields).length === 0) setProblem(getErrorMessage(error));
      },
    });
  }

  return (
    <Card>
      <form ref={form} onSubmit={submit} noValidate aria-label="Profile">
        <div className="flex items-center gap-3 border-b border-line px-4 py-3.5">
          <Avatar name={values.name.trim() || user.name} size="lg" />
          <div className="min-w-0">
            <p className="truncate font-medium text-fg">{values.name.trim() || user.name}</p>
            <p className="truncate text-sm text-fg-muted">
              Member since {formatDate(user.createdAt, user.timezone)}
            </p>
          </div>
        </div>

        <div className="space-y-5 p-4">
          {problem && formError(problem)}
          <div className="grid gap-5 sm:grid-cols-2">
            <FormField label="Name" required error={errors.name}>
              {(props) => (
                <Input
                  {...props}
                  autoComplete="name"
                  maxLength={PROFILE_LIMITS.name}
                  value={values.name}
                  onChange={(e) => set('name', e.target.value)}
                />
              )}
            </FormField>
            <FormField label="Business name" required error={errors.businessName}>
              {(props) => (
                <Input
                  {...props}
                  autoComplete="organization"
                  maxLength={PROFILE_LIMITS.businessName}
                  value={values.businessName}
                  onChange={(e) => set('businessName', e.target.value)}
                />
              )}
            </FormField>
          </div>

          <FormField
            label="Email"
            markOptional={false}
            hint="Your sign-in email can't be changed here."
          >
            {(props) => <Input {...props} value={user.email} readOnly disabled />}
          </FormField>

          <FormField
            label="Time zone"
            required
            error={errors.timezone}
            hint="Dates, reminders and the dashboard's days follow this time zone."
          >
            {(props) => (
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                <Select
                  {...props}
                  value={values.timezone}
                  onChange={(e) => set('timezone', e.target.value)}
                  className="sm:max-w-sm sm:flex-1"
                >
                  {groups.map(({ region, zones: options }) => (
                    <optgroup key={region} label={region}>
                      {options.map((zone) => (
                        <option key={zone.value} value={zone.value}>
                          {zone.label}
                        </option>
                      ))}
                    </optgroup>
                  ))}
                </Select>
                {deviceZone && deviceZone !== values.timezone && (
                  <Button size="sm" variant="ghost" onClick={() => set('timezone', deviceZone)}>
                    <LocateFixed aria-hidden className="size-3.5" />
                    Use this device's ({deviceZone})
                  </Button>
                )}
              </div>
            )}
          </FormField>
        </div>

        <div className="flex items-center justify-end gap-2 rounded-b-xl border-t border-line bg-surface-subtle px-4 py-3">
          {dirty && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setValues(profileFromUser(user));
                setErrors({});
                setProblem(null);
              }}
              disabled={update.isPending}
            >
              Discard changes
            </Button>
          )}
          <Button type="submit" variant="primary" size="sm" disabled={!dirty || update.isPending}>
            {update.isPending ? 'Saving…' : 'Save changes'}
          </Button>
        </div>
      </form>
    </Card>
  );
}

/**
 * Changing the password: the current one, then the new one twice. On success the other
 * devices are signed out (the API does that) and this one stays signed in.
 */
export function PasswordForm() {
  const toast = useToast();
  const change = useChangePassword();
  const form = useRef<HTMLFormElement>(null);
  const [values, setValues] = useState<PasswordValues>(EMPTY_PASSWORDS);
  const [errors, setErrors] = useState<PasswordErrors>({});
  const [problem, setProblem] = useState<string | null>(null);

  function set(field: PasswordField, value: string) {
    const next = { ...values, [field]: value };
    setValues(next);
    if (errors[field]) setErrors((e) => ({ ...e, [field]: validatePasswords(next)[field] }));
  }

  const focusFirstProblem = () =>
    requestAnimationFrame(() =>
      form.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus(),
    );

  function submit(event: FormEvent) {
    event.preventDefault();
    const found = validatePasswords(values);
    setErrors(found);
    setProblem(null);
    if (Object.keys(found).length > 0) return focusFirstProblem();
    change.mutate(toChangePassword(values), {
      onSuccess: ({ otherSessionsSignedOut: n }) => {
        setValues(EMPTY_PASSWORDS);
        toast({
          title: 'Password changed',
          description:
            n > 0
              ? `Signed out of ${n} other ${n === 1 ? 'device' : 'devices'}. You're still signed in here.`
              : "You're still signed in here.",
        });
      },
      onError: (error) => {
        const fields = passwordErrorsFromApi(error);
        setErrors(fields);
        if (Object.keys(fields).length === 0) setProblem(getErrorMessage(error));
        else focusFirstProblem();
      },
    });
  }

  return (
    <Card>
      <form ref={form} onSubmit={submit} noValidate aria-label="Change password">
        <div className="space-y-5 p-4">
          {problem && formError(problem)}
          <FormField label="Current password" required error={errors.currentPassword}>
            {(props) => (
              <PasswordInput
                {...props}
                autoComplete="current-password"
                value={values.currentPassword}
                onChange={(e) => set('currentPassword', e.target.value)}
                className="sm:max-w-sm"
              />
            )}
          </FormField>
          <div className="grid gap-5 sm:grid-cols-2">
            <FormField
              label="New password"
              required
              error={errors.newPassword}
              hint={`At least ${PASSWORD_MIN_LENGTH} characters. A few unrelated words make a strong, memorable one.`}
            >
              {(props) => (
                <PasswordInput
                  {...props}
                  autoComplete="new-password"
                  value={values.newPassword}
                  onChange={(e) => set('newPassword', e.target.value)}
                />
              )}
            </FormField>
            <FormField label="Confirm new password" required error={errors.confirmPassword}>
              {(props) => (
                <PasswordInput
                  {...props}
                  autoComplete="new-password"
                  value={values.confirmPassword}
                  onChange={(e) => set('confirmPassword', e.target.value)}
                />
              )}
            </FormField>
          </div>
        </div>
        <div className="flex items-center justify-between gap-3 rounded-b-xl border-t border-line bg-surface-subtle px-4 py-3">
          <p className="text-xs text-fg-subtle">Your other devices will be signed out.</p>
          <Button type="submit" variant="primary" size="sm" disabled={change.isPending}>
            <KeyRound aria-hidden className="size-3.5" />
            {change.isPending ? 'Changing…' : 'Change password'}
          </Button>
        </div>
      </form>
    </Card>
  );
}
