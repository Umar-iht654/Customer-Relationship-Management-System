/**
 * Two filter changes in quick succession (e.g. "Clear filters" then picking a date, before
 * React re-renders) must both apply: the second must build on the first, not on the URL
 * as it was at the last render.
 */
import { act, renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { describe, expect, it } from 'vitest';
import { useCustomerFilters } from '../features/customers/useCustomerFilters.ts';
import { useTimelineFilters } from '../features/contact-history/useTimelineFilters.ts';

/** Renders a hook inside a router at `url`, exposing the router to read the final URL. */
function renderWithRouter<T>(hook: () => T, url: string) {
  let router!: ReturnType<typeof createMemoryRouter>;
  const wrapper = ({ children }: { children: ReactNode }) => {
    router ??= createMemoryRouter([{ path: '*', element: children }], { initialEntries: [url] });
    return <RouterProvider router={router} />;
  };
  const result = renderHook(hook, { wrapper });
  return { ...result, search: () => router.state.location.search };
}

describe('quick successive filter changes', () => {
  it('timeline: clearing, then setting a date, keeps both changes', () => {
    const { result, search } = renderWithRouter(
      () => useTimelineFilters('Europe/London'),
      '/c?type=MEETING',
    );

    act(() => {
      result.current.clear();
      result.current.update({ from: '2026-11-15' });
    });

    expect(search()).toBe('?from=2026-11-15');
  });

  it('customers: two filters chosen back to back both apply', () => {
    const { result, search } = renderWithRouter(() => useCustomerFilters(), '/customers');

    act(() => {
      result.current.update({ status: 'WON' });
      result.current.update({ source: 'REFERRAL' });
    });

    expect(search()).toBe('?status=WON&source=REFERRAL');
  });
});
