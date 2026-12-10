import { type FormEvent, useState } from 'react';
import { Link, Navigate, type Location, useLocation } from 'react-router';
import { getErrorMessage } from '../../api/errors.ts';
import { LoadingState } from '../../components/feedback/LoadingState.tsx';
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

  const inputClass =
    'mt-2 w-full rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-white outline-none focus:border-blue-400';

  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-950 px-6 text-white">
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-sm rounded-2xl border border-slate-800 bg-slate-900 p-8"
      >
        <h1 className="text-2xl font-bold">Log in</h1>

        <label className="mt-6 block text-sm text-slate-300">
          Email
          <input
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className={inputClass}
          />
        </label>

        <label className="mt-4 block text-sm text-slate-300">
          Password
          <input
            type="password"
            autoComplete="current-password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className={inputClass}
          />
        </label>

        {login.isError && (
          <p role="alert" className="mt-4 text-sm text-red-300">
            {getErrorMessage(login.error)}
          </p>
        )}

        <button
          type="submit"
          disabled={login.isPending}
          className="mt-6 w-full rounded-lg bg-blue-500 px-4 py-2 font-medium hover:bg-blue-400 disabled:opacity-60"
        >
          {login.isPending ? 'Logging in…' : 'Log in'}
        </button>

        <p className="mt-6 text-center text-sm text-slate-400">
          <Link to="/" className="hover:text-white">
            Back to home
          </Link>
        </p>
      </form>
    </main>
  );
}
