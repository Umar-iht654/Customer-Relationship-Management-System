import { Router } from 'express';
import { healthRouter } from './modules/health/health.routes.js';

/** All API routes, mounted under /api/v1 in app.ts. Add new feature modules here. */
export const apiRouter = Router();

apiRouter.use('/health', healthRouter);
// Upcoming: apiRouter.use('/auth', authRouter);
//           apiRouter.use('/customers', customerRouter);
//           apiRouter.use('/dashboard', dashboardRouter);
