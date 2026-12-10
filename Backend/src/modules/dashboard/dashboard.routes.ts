import { Router } from 'express';
import { authenticate } from '../../middleware/authenticate.js';
import * as dashboardController from './dashboard.controller.js';

export function createDashboardRouter(): Router {
  const router = Router();
  router.use(authenticate);

  router.get('/customers', dashboardController.customerStats);
  router.get('/contact-history', dashboardController.contactStats);
  router.get('/activity', dashboardController.activity);

  return router;
}
