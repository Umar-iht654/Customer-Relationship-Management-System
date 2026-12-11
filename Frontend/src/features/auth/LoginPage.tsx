import { type FormEvent, useState } from 'react';
import { BellRing, LineChart, Users } from 'lucide-react';
import { Link, Navigate, type Location, useLocation } from 'react-router';
import { getErrorMessage } from '../../api/errors.ts';
import { LoadingState } from '../../components/feedback/LoadingState.tsx';
import { BrandMark } from '../../components/layout/BrandMark.tsx';
import { Button } from '../../components/ui/Button.tsx';
import { Field, Input } from '../../components/ui/fields.tsx';
import { useLogin, useSession } from './hooks.ts';

const DEFAULT_REDIRECT = '/dashboard';

/** Where to go after signing in: the page RequireAuth sent us from, or the dashboard. */
function redirectTarget(state: unknown): string {
  const from = (state as { from?: Location } | null)?.from;
  return from ? `${from.pathname}${from.search}${from.hash}` : DEFAULT_REDIRECT;
}

export function LoginPage() {
  const session = useSession();
  const login = useLogin();
  const location = useLocation();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  if (session.isPending) return <LoadingState fullPage />;
  if (session.data) return <Navigate to={redirectTarget(location.state)} replace />;

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    // On success the session query updates and the <Navigate> above redirects.
    login.mutate({ email, password });
  }

  return (
    <main className="grid min-h-screen bg-canvas lg:grid-cols-2">
      <BrandPanel />

      <div className="flex items-center justify-center px-6 py-12">
        <div className="w-full max-w-sm">
          <div className="lg:hidden">
            <BrandMark />
          </div>
          <h1 className="mt-8 text-2xl font-semibold tracking-tight text-slate-900 lg:mt-0">
            Log in
          </h1>
          <p className="mt-1.5 text-sm text-slate-500">Welcome back. Sign in to your CRM.</p>

          <form onSubmit={handleSubmit} className="mt-8 space-y-5">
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
              />
            </Field>

            {login.isError && (
              <p
                role="alert"
                className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700"
              >
                {getErrorMessage(login.error)}
              </p>
            )}

            <Button type="submit" variant="primary" disabled={login.isPending} className="w-full">
              {login.isPending ? 'Logging in…' : 'Log in'}
            </Button>
          </form>

          <p className="mt-8 text-center text-sm text-slate-500">
            <Link to="/" className="font-medium text-blue-600 hover:text-blue-500">
              Back to home
            </Link>
          </p>
        </div>
      </div>
    </main>
  );
}

/** What the app does today, beside the form on wide screens. */
const HIGHLIGHTS = [
  { icon: Users, text: 'Every customer in one place, from new lead to won' },
  { icon: LineChart, text: 'New customers and interactions over time' },
  { icon: BellRing, text: 'See which open-pipeline customers have gone quiet' },
];

function BrandPanel() {
  return (
    <div className="relative hidden overflow-hidden bg-slate-950 p-12 lg:flex lg:flex-col lg:justify-between">
      <div
        aria-hidden
        className="absolute -top-40 -left-40 size-[32rem] rounded-full bg-blue-600/30 blur-3xl"
      />
      <div
        aria-hidden
        className="absolute -right-32 -bottom-40 size-[30rem] rounded-full bg-violet-600/30 blur-3xl"
      />
      <div className="relative">
        <BrandMark inverted />
      </div>
      <div className="relative max-w-md">
        <h2 className="text-3xl font-semibold tracking-tight text-white">
          Keep every customer relationship moving.
        </h2>
        <ul className="mt-8 space-y-4">
          {HIGHLIGHTS.map(({ icon: Icon, text }) => (
            <li key={text} className="flex items-center gap-3 text-slate-300">
              <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-white/10 text-blue-200 ring-1 ring-white/10">
                <Icon aria-hidden className="size-4" />
              </span>
              {text}
            </li>
          ))}
        </ul>
      </div>
      <p className="relative text-sm text-slate-500">A CRM for small businesses.</p>
    </div>
  );
}
