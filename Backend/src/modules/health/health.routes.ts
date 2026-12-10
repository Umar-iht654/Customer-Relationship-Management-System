import { Router } from 'express';
import * as healthController from './health.controller.js';

export const healthRouter = Router();

healthRouter.get('/', healthController.live);
healthRouter.get('/ready', healthController.ready);
