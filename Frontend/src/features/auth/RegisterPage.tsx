import { Globe } from 'lucide-react';
import { type FormEvent, useEffect, useRef, useState } from 'react';
import { Link, Navigate, useLocation } from 'react-router';
import { getErrorMessage } from '../../api/errors.ts';
import { LoadingState } from '../../components/feedback/LoadingState.tsx';
import { useToast } from '../../components/feedback/toast.ts';
import { Button } from '../../components/ui/Button.tsx';
import { FormField, Input, PasswordInput } from '../../components/ui/fields.tsx';
import { AuthLayout } from './AuthLayout.tsx';
import { readAuthState, redirectTarget } from './authState.ts';
import { useRegister, useSession } from './hooks.ts';
import {
  detectTimeZone,
  EMPTY_REGISTER,
  isDuplicateAccount,
  PASSWORD_MAX_LENGTH,
  PASSWORD_MIN_LENGTH,
  REGISTER_LIMITS,
  type RegisterErrors,
  type RegisterField,
  registerErrorsFromApi,
  type RegisterValues,
  toRegisterRequest,
  validateRegister,
  validateRegisterField,
} from './registerForm.ts';

const DUPLICATE_MESSAGE = 'An account with this email already exists';

export function RegisterPage() {
  const session = useSession();
  const register = useRegister();
  const toast = useToast();
  const location = useLocation();
  const { from, email: suggestedEmail } = readAuthState(location.state);
  const [timeZone] = useState(detectTimeZone);

  const form = useRef<HTMLFormElement>(null);
  const [values, setValues] = useState<RegisterValues>({
    ...EMPTY_REGISTER,
    email: suggestedEmail ?? '',
  });
  const [errors, setErrors] = useState<RegisterErrors>({});
  const [edited, setEdited] = useState<ReadonlySet<RegisterField>>(() => new Set());
  const [submitCount, setSubmitCount] = useState(0);
  const [formError, setFormError] = useState<string | null>(null);
  /** Fields whose error came from the API: kept until the user changes that field. */
  const [serverErrorFields, setServerErrorFields] = useState<ReadonlySet<RegisterField>>(
    () => new Set(),
  );
  /** The email the API said is taken (to offer logging in with it). */
  const [takenEmail, setTakenEmail] = useState<string | null>(null);

  // After a submit that found problems, move focus to the first one.
  useEffect(() => {
    if (submitCount > 0) form.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
  }, [submitCount]);

  if (session.isPending) return <LoadingState fullPage />;
  // Signed in (already, or just now): carry on to where they were going.
  if (session.data) return <Navigate to={redirectTarget(location.state)} replace />;

  function setValue(name: RegisterField, value: string) {
    setValues((current) => ({ ...current, [name]: value }));
    if (!edited.has(name)) setEdited((current) => new Set(current).add(name));
    if (name === 'email' && takenEmail) setTakenEmail(null);
    if (serverErrorFields.has(name)) {
      setServerErrorFields((current) => new Set([...current].filter((f) => f !== name)));
      setErrors((current) => ({ ...current, [name]: validateRegisterField(name, value) }));
      return;
    }
    // Once a field shows an error, re-check it as the user fixes it.
    if (errors[name])
      setErrors((current) => ({ ...current, [name]: validateRegisterField(name, value) }));
  }

  function checkField(name: RegisterField) {
    if (!edited.has(name) && submitCount === 0) return; // don't flag fields just tabbed past
    // The API's verdict stands until the field changes. (Clearing it on blur would also move
    // the "Log in instead" link out from under the pointer mid-click.)
    if (serverErrorFields.has(name)) return;
    setErrors((current) => ({ ...current, [name]: validateRegisterField(name, values[name]) }));
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);
    const found = validateRegister(values);
    setErrors(found);
    if (Object.keys(found).length > 0) {
      setSubmitCount((n) => n + 1);
      return;
    }
    const request = toRegisterRequest(values, timeZone);
    register.mutate(request, {
      onSuccess: (user) =>
        toast({
          title: `Welcome, ${user.name.split(' ')[0]}!`,
          description: 'Your account is ready.',
        }),
      onError: (error) => {
        if (isDuplicateAccount(error)) {
          setTakenEmail(request.email);
          setErrors({ email: DUPLICATE_MESSAGE });
          setServerErrorFields(new Set(['email']));
          setSubmitCount((n) => n + 1);
          return;
        }
        const fieldErrors = registerErrorsFromApi(error);
        if (Object.keys(fieldErrors).length > 0) {
          setErrors(fieldErrors);
          setServerErrorFields(new Set(Object.keys(fieldErrors) as RegisterField[]));
          setSubmitCount((n) => n + 1);
        } else {
          setFormError(getErrorMessage(error)); // rate limited, server or network trouble
        }
      },
    });
  }

  const passwordLength = values.password.length;
  const passwordHint =
    passwordLength === 0
      ? `At least ${PASSWORD_MIN_LENGTH} characters. A few unrelated words make a strong password that's easy to remember.`
      : passwordLength < PASSWORD_MIN_LENGTH
        ? `${PASSWORD_MIN_LENGTH - passwordLength} more character${PASSWORD_MIN_LENGTH - passwordLength === 1 ? '' : 's'} to go`
        : 'Long enough';

  return (
    <AuthLayout
      title="Create your account"
      description="Start tracking your customers and pipeline."
      footer={
        <>
          <p>
            Already have an account?{' '}
            <Link
              to="/login"
              state={{ from, email: values.email.trim() || undefined }}
              className="font-medium text-accent-fg hover:text-accent-hover"
            >
              Log in
            </Link>
          </p>
          <p>
            <Link to="/" className="font-medium text-fg-muted hover:text-fg">
              Back to home
            </Link>
          </p>
        </>
      }
    >
      <form ref={form} onSubmit={handleSubmit} noValidate className="space-y-5">
        <FormField label="Your name" required error={errors.name}>
          {(props) => (
            <Input
              {...props}
              autoComplete="name"
              maxLength={REGISTER_LIMITS.name}
              value={values.name}
              onChange={(e) => setValue('name', e.target.value)}
              onBlur={() => checkField('name')}
              autoFocus={!suggestedEmail}
            />
          )}
        </FormField>
        <FormField label="Business name" required error={errors.businessName}>
          {(props) => (
            <Input
              {...props}
              autoComplete="organization"
              maxLength={REGISTER_LIMITS.businessName}
              value={values.businessName}
              onChange={(e) => setValue('businessName', e.target.value)}
              onBlur={() => checkField('businessName')}
            />
          )}
        </FormField>
        <FormField
          label="Email"
          required
          error={errors.email}
          hint={
            takenEmail && (
              <Link
                to="/login"
                state={{ from, email: takenEmail }}
                className="font-medium text-accent-fg hover:text-accent-hover"
              >
                Log in with this email instead
              </Link>
            )
          }
        >
          {(props) => (
            <Input
              {...props}
              type="email"
              inputMode="email"
              autoComplete="email"
              maxLength={REGISTER_LIMITS.email}
              value={values.email}
              onChange={(e) => setValue('email', e.target.value)}
              onBlur={() => checkField('email')}
            />
          )}
        </FormField>
        <FormField
          label="Password"
          required
          error={errors.password}
          hint={!errors.password && passwordHint}
        >
          {(props) => (
            <PasswordInput
              {...props}
              autoComplete="new-password"
              maxLength={PASSWORD_MAX_LENGTH}
              value={values.password}
              onChange={(e) => setValue('password', e.target.value)}
              onBlur={() => checkField('password')}
            />
          )}
        </FormField>

        {timeZone && (
          <p className="flex items-start gap-2 text-sm text-fg-muted">
            <Globe aria-hidden className="mt-0.5 size-4 shrink-0" />
            <span>
              Dates and dashboards will use your time zone,{' '}
              <strong className="font-medium text-fg">{timeZone}</strong>.
            </span>
          </p>
        )}

        {formError && (
          <p
            role="alert"
            className="rounded-lg border border-danger-line bg-danger-soft px-3 py-2 text-sm text-danger"
          >
            {formError}
          </p>
        )}

        <Button type="submit" variant="primary" disabled={register.isPending} className="w-full">
          {register.isPending ? 'Creating your account…' : 'Create account'}
        </Button>
      </form>
    </AuthLayout>
  );
}
