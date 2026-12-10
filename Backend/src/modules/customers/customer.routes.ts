import { Router } from 'express';
import { authenticate } from '../../middleware/authenticate.js';
import * as customerController from './customer.controller.js';

export function createCustomerRouter(): Router {
  const router = Router();

  // Every customer route requires a logged-in user and only sees that user's customers.
  router.use(authenticate);

  router.get('/', customerController.list);
  router.post('/', customerController.create);
  router.get('/:id', customerController.get);
  router.patch('/:id', customerController.update);
  router.delete('/:id', customerController.remove);
  router.post('/:id/restore', customerController.restore);

  return router;
}
