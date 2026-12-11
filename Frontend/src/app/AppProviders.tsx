import { type QueryClient, QueryClientProvider, useQueryClient } from '@tanstack/react-query';
import { ReactQueryDevtools } from '@tanstack/react-query-devtools';
import { type ReactNode, useEffect } from 'react';
import { onSessionEnded } from '../api/session.ts';
import { ToastProvider } from '../components/feedback/Toaster.tsx';
import { clearSessionData } from '../features/auth/api.ts';

/**
 * When the server ends the session (expired, revoked, logged out in another tab), drop
 * every cached record and mark the user signed out; RequireAuth then redirects to /login.
 */
function SessionEndedHandler() {
  const queryClient = useQueryClient();
  useEffect(() => onSessionEnded(() => clearSessionData(queryClient)), [queryClient]);
  return null;
}

interface AppProvidersProps {
  queryClient: QueryClient;
  children: ReactNode;
}

/** App-wide providers. Tests render the same providers with a fresh QueryClient. */
export function AppProviders({ queryClient, children }: AppProvidersProps) {
  return (
    <QueryClientProvider client={queryClient}>
      <SessionEndedHandler />
      <ToastProvider>{children}</ToastProvider>
      {import.meta.env.DEV && import.meta.env.MODE !== 'test' && (
        <ReactQueryDevtools buttonPosition="bottom-right" />
      )}
    </QueryClientProvider>
  );
}
