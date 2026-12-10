import cookieParser from 'cookie-parser';
import cors from 'cors';
import express, { type Express } from 'express';
import helmet from 'helmet';
import { env } from './config/env.js';
import { httpLogger } from './lib/logger.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';
import { createRateLimiter } from './middleware/rateLimit.js';
import { createApiRouter } from './routes.js';

/**
 * Builds the Express app without starting a server, so tests can drive it with
 * supertest. `server.ts` is the only place that calls `listen`.
 */
export function createApp(): Express {
  const app = express();

  // Behind N reverse proxies, trust N hops of X-Forwarded-For for the client IP.
  app.set('trust proxy', env.TRUST_PROXY);
  // ETags would let browsers revalidate and reuse cached private data; responses are no-store.
  app.set('etag', false);

  app.use(httpLogger);
  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          // Over plain http://localhost, Safari/WebKit honours this and rewrites the docs page's
          // assets to https://, breaking them. Only meaningful once the API is served over HTTPS.
          upgradeInsecureRequests: env.NODE_ENV === 'production' ? [] : null,
        },
      },
    }),
  );
  app.use(
    cors({
      origin: env.CORS_ORIGINS,
      credentials: true, // the refresh-token cookie needs this
    }),
  );
  app.use(createRateLimiter({ windowMs: 15 * 60 * 1000, limit: 500 }));
  app.use(express.json({ limit: '100kb' }));
  app.use(cookieParser());

  app.use('/api/v1', createApiRouter());

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
