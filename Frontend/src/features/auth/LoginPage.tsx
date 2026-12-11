import { type FormEvent, useState } from 'react';
import { Link, Navigate, useLocation } from 'react-router';
import { getErrorMessage } from '../../api/errors.ts';
import { LoadingState } from '../../components/feedback/LoadingState.tsx';
import { Button } from '../../components/ui/Button.tsx';
import { Field, Input } from '../../components/ui/fields.tsx';
import { AuthLayout } from './AuthLayout.tsx';
import { readAuthState, redirectTarget } from './authState.ts';
import { useLogin, useSession } from './hooks.ts';

export function LoginPage() {
  const session = useSession();
  const login = useLogin();
  const location = useLocation();
  const { from, email: suggestedEmail } = readAuthState(location.state);
  const [email, setEmail] = useState(suggestedEmail ?? '');
  const [password, setPassword] = useState('');

  if (session.isPending) return <LoadingState fullPage />;
  if (session.data) return <Navigate to={redirectTarget(location.state)} replace />;

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    // On success the session query updates and the <Navigate> above redirects.
    login.mutate({ email, password });
  }

  return (
    <AuthLayout
      title="Log in"
      description="Welcome back. Sign in to your CRM."
      footer={
        <>
          <p>
            New here?{' '}
            {/* Keep where the visitor was heading, so signing up returns them there too. */}
            <Link
              to="/register"
              state={{ from, email: email.trim() || undefined }}
              className="font-medium text-accent-fg hover:text-accent-hover"
            >
              Create an account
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
      <form onSubmit={handleSubmit} className="space-y-5">
        <Field label="Email">
          <Input
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </Field>
        <Field label="Password">
          <Input
            type="password"
            autoComplete="current-password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoFocus={!!suggestedEmail}
          />
        </Field>

        {login.isError && (
          <p
            role="alert"
            className="rounded-lg border border-danger-line bg-danger-soft px-3 py-2 text-sm text-danger"
          >
            {getErrorMessage(login.error)}
          </p>
        )}

        <Button type="submit" variant="primary" disabled={login.isPending} className="w-full">
          {login.isPending ? 'Logging in…' : 'Log in'}
        </Button>
      </form>
    </AuthLayout>
  );
}
