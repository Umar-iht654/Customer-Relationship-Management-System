import type { RouteObject } from 'react-router';
import { LoadingState } from '../components/feedback/LoadingState.tsx';
import { AppLayout } from '../components/layout/AppLayout.tsx';
import { LoginPage } from '../features/auth/LoginPage.tsx';
import { RegisterPage } from '../features/auth/RegisterPage.tsx';
import { RequireAuth } from '../features/auth/RequireAuth.tsx';
import { LandingPage } from '../features/landing/LandingPage.tsx';
import { NotFoundPage } from '../pages/NotFoundPage.tsx';
import { RouteErrorPage } from '../pages/RouteErrorPage.tsx';

/**
 * The route table. Shared by the browser router (main.tsx) and memory routers in tests,
 * so tests exercise the real routes and guards.
 *
 * Signed-in pages are loaded on demand (`lazy`), so the charting library only downloads
 * with the dashboard, and the login page stays small.
 */
export const routes: RouteObject[] = [
  {
    errorElement: <RouteErrorPage />,
    // Shown on a first visit while a lazy page's code loads.
    hydrateFallbackElement: <LoadingState fullPage />,
    children: [
      { path: '/', element: <LandingPage /> },
      { path: '/login', element: <LoginPage /> },
      { path: '/register', element: <RegisterPage /> },
      {
        // Everything below requires a signed-in user.
        element: <RequireAuth />,
        children: [
          {
            element: <AppLayout />,
            children: [
              {
                path: '/dashboard',
                lazy: async () => ({
                  Component: (await import('../features/dashboard/DashboardPage.tsx'))
                    .DashboardPage,
                }),
              },
              {
                path: '/customers',
                lazy: async () => ({
                  Component: (await import('../features/customers/CustomersPage.tsx'))
                    .CustomersPage,
                }),
              },
              {
                path: '/customers/:customerId',
                lazy: async () => ({
                  Component: (await import('../features/customers/CustomerProfilePage.tsx'))
                    .CustomerProfilePage,
                }),
              },
              {
                path: '/pipeline',
                lazy: async () => ({
                  Component: (await import('../features/pipeline/PipelinePage.tsx')).PipelinePage,
                }),
              },
              {
                path: '/reminders',
                lazy: async () => ({
                  Component: (await import('../features/reminders/RemindersPage.tsx'))
                    .RemindersPage,
                }),
              },
              {
                path: '/settings',
                lazy: async () => ({
                  Component: (await import('../features/settings/SettingsPage.tsx')).SettingsPage,
                }),
              },
            ],
          },
        ],
      },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
];
