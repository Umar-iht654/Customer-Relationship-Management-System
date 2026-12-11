import { useCallback, useEffect, useRef } from 'react';
import { type NavigateOptions, useSearchParams } from 'react-router';

/**
 * `useSearchParams`, with an updater that always builds on the latest query string,
 * including changes made since the last render.
 *
 * React Router's own `setSearchParams(fn)` passes `fn` the params from the last render, so
 * two quick changes (e.g. "Clear filters" then a date, before React re-renders) lose the
 * first. Here each update starts from the newest params, applied or still pending.
 */
export function useSearchParamsState() {
  const [searchParams, setSearchParams] = useSearchParams();
  const latest = useRef(searchParams);
  useEffect(() => {
    latest.current = searchParams; // also picks up Back/Forward and links
  }, [searchParams]);

  const update = useCallback(
    (change: (current: URLSearchParams) => URLSearchParams, options?: NavigateOptions) => {
      const next = change(new URLSearchParams(latest.current));
      latest.current = next;
      setSearchParams(next, options);
    },
    [setSearchParams],
  );

  return [searchParams, update] as const;
}
