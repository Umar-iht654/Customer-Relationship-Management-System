import { isRouteErrorResponse, useRouteError } from 'react-router';
import { ErrorState } from '../components/feedback/ErrorState.tsx';
import { NotFoundPage } from './NotFoundPage.tsx';

/** Shown when a route throws while rendering, instead of a blank screen. */
export function RouteErrorPage() {
  const error = useRouteError();
  if (isRouteErrorResponse(error) && error.status === 404) return <NotFoundPage />;

  return (
    <main className="flex min-h-screen items-center justify-center bg-surface-subtle p-6">
      <div className="w-full max-w-lg">
        <ErrorState error={error} onRetry={() => window.location.reload()} />
      </div>
    </main>
  );
}
