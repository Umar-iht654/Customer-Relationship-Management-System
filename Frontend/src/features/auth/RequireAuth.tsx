import { Navigate, Outlet, useLocation } from 'react-router';
import { ErrorState } from '../../components/feedback/ErrorState.tsx';
import { LoadingState } from '../../components/feedback/LoadingState.tsx';
import { useSession } from './hooks.ts';

/** Layout route for signed-in pages: sends visitors to /login and back again afterwards. */
export function RequireAuth() {
  const session = useSession();
  const location = useLocation();

  if (session.isPending) return <LoadingState label="Checking your session…" fullPage />;
  if (session.isError) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-surface-subtle p-6">
        <div className="w-full max-w-lg">
          <ErrorState
            error={session.error}
            title="Couldn't check your session"
            onRetry={() => void session.refetch()}
          />
        </div>
      </main>
    );
  }
  if (!session.data) return <Navigate to="/login" replace state={{ from: location }} />;
  return <Outlet />;
}
