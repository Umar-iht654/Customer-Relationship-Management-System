import { isRouteErrorResponse, useRouteError } from 'react-router';
import { ErrorState } from '../components/feedback/ErrorState.tsx';
import { NotFoundPage } from './NotFoundPage.tsx';

/** Shown when a route throws while rendering, instead of a blank screen. */
export function RouteErrorPage() {
  const error = useRouteError();
  if (isRouteErrorResponse(error) && error.status === 404) return <NotFoundPage />;

  return (
    <main className="min-h-screen bg-slate-950 p-6 text-white">
      <ErrorState error={error} onRetry={() => window.location.reload()} />
    </main>
  );
}
