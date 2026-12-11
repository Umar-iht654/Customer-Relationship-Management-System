import { Router } from 'express';
import swaggerUi from 'swagger-ui-express';
import { createDocument } from 'zod-openapi';
import { authPaths } from '../modules/auth/auth.openapi.js';
import { contactHistoryPaths } from '../modules/contact-history/contactHistory.openapi.js';
import { customerPaths } from '../modules/customers/customer.openapi.js';
import { dashboardPaths } from '../modules/dashboard/dashboard.openapi.js';
import { healthPaths } from '../modules/health/health.openapi.js';
import { notePaths } from '../modules/notes/note.openapi.js';
import { reminderPaths } from '../modules/reminders/reminder.openapi.js';

/**
 * The OpenAPI document is generated from the same Zod schemas that validate
 * requests, so the docs can't drift from what the API actually accepts.
 * Each module contributes its paths; add new ones here.
 */
export const openApiDocument = createDocument({
  openapi: '3.1.0',
  info: {
    title: 'CRM API',
    version: '1.0.0',
    description:
      'REST API for the small-business CRM.\n\n' +
      '**Auth flow:** `POST /auth/login` returns an access token (send it as ' +
      '`Authorization: Bearer <token>`) and sets an httpOnly refresh cookie. When a request ' +
      'fails with `TOKEN_EXPIRED`, call `POST /auth/refresh` (with credentials) and retry.\n\n' +
      '**Errors** always look like `{ "error": { "code", "message", "details?", "requestId" } }`; ' +
      'branch on `code`.',
  },
  servers: [{ url: '/api/v1' }],
  tags: [
    { name: 'Auth', description: 'Registration, login and session management' },
    { name: 'Customers', description: 'Customer records, search and the trash' },
    { name: 'Contact history', description: 'Calls, emails, meetings and messages with customers' },
    {
      name: 'Notes',
      description: 'Free-text notes kept on a customer, separate from contact history',
    },
    {
      name: 'Reminders',
      description: 'Follow-up reminders on customers: due dates and completion',
    },
    { name: 'Dashboard', description: 'Statistics and recent activity' },
    { name: 'Health', description: 'Service status' },
  ],
  components: {
    securitySchemes: {
      bearerAuth: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' },
    },
  },
  paths: {
    ...authPaths,
    ...customerPaths,
    ...contactHistoryPaths,
    ...notePaths,
    ...reminderPaths,
    ...dashboardPaths,
    ...healthPaths,
  },
});

/** Serves `/openapi.json` and an interactive Swagger UI at `/docs`. */
export function createDocsRouter(): Router {
  const router = Router();
  router.get('/openapi.json', (_req, res) => {
    res.json(openApiDocument);
  });
  router.use(
    '/docs',
    swaggerUi.serve,
    swaggerUi.setup(openApiDocument, {
      customSiteTitle: 'CRM API docs',
      swaggerOptions: { withCredentials: true, persistAuthorization: true },
    }),
  );
  return router;
}
