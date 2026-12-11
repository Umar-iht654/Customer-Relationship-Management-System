import '@testing-library/jest-dom/vitest';
import { cleanup, configure } from '@testing-library/react';
import { afterAll, afterEach, beforeAll } from 'vitest';
import { setAccessToken } from '../api/session.ts';
import { server } from './server.ts';

// Pages are lazy-loaded routes; in tests their first import is compiled on demand, which can
// outlast Testing Library's default 1s wait for findBy*/waitFor.
configure({ asyncUtilTimeout: 5000 });

// A request with no handler is a bug in the test (or an unexpected call): fail loudly.
beforeAll(() => server.listen({ onUnhandledFrame: 'error' }));
afterEach(() => {
  cleanup();
  server.resetHandlers();
  setAccessToken(null);
});
afterAll(() => server.close());
