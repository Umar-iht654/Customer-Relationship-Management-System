import { Router } from 'express';
import { createDocsRouter } from './docs/openapi.js';
import { createAuthRouter } from './modules/auth/auth.routes.js';
import { createCustomerRouter } from './modules/customers/customer.routes.js';
import { healthRouter } from './modules/health/health.routes.js';

/** All API routes, mounted under /api/v1 in app.ts. Add new feature modules here. */
export function createApiRouter(): Router {
  const router = Router();

  router.use('/health', healthRouter);
  router.use('/auth', createAuthRouter());
  router.use('/customers', createCustomerRouter());
  router.use(createDocsRouter()); // /openapi.json and /docs

  return router;
}
