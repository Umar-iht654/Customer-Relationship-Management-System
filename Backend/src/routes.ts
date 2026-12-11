import { Router } from 'express';
import { createDocsRouter } from './docs/openapi.js';
import { createAuthRouter } from './modules/auth/auth.routes.js';
import {
  createContactHistoryRouter,
  createCustomerContactHistoryRouter,
} from './modules/contact-history/contactHistory.routes.js';
import { createCustomerRouter } from './modules/customers/customer.routes.js';
import { createDashboardRouter } from './modules/dashboard/dashboard.routes.js';
import { healthRouter } from './modules/health/health.routes.js';
import { createCustomerNoteRouter, createNoteRouter } from './modules/notes/note.routes.js';
import {
  createCustomerReminderRouter,
  createReminderRouter,
} from './modules/reminders/reminder.routes.js';

/** All API routes, mounted under /api/v1 in app.ts. Add new feature modules here. */
export function createApiRouter(): Router {
  const router = Router();

  // API responses hold private CRM data: never store them in browser or proxy caches
  // (e.g. a shared computer's disk cache after logout).
  router.use((_req, res, next) => {
    res.set('Cache-Control', 'no-store');
    next();
  });

  router.use('/health', healthRouter);
  router.use('/auth', createAuthRouter());
  // Nested customer routes first, so /customers/:id/... isn't routed through the customer router.
  router.use('/customers/:customerId/contact-history', createCustomerContactHistoryRouter());
  router.use('/customers/:customerId/notes', createCustomerNoteRouter());
  router.use('/customers/:customerId/reminders', createCustomerReminderRouter());
  router.use('/customers', createCustomerRouter());
  router.use('/contact-history', createContactHistoryRouter());
  router.use('/notes', createNoteRouter());
  router.use('/reminders', createReminderRouter());
  router.use('/dashboard', createDashboardRouter());
  router.use(createDocsRouter()); // /openapi.json and /docs

  return router;
}
