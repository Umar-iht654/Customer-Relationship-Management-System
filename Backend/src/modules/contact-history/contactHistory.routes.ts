import { Router } from 'express';
import { authenticate } from '../../middleware/authenticate.js';
import * as contactHistoryController from './contactHistory.controller.js';

/** `/contact-history`: the activity feed and individual entries. */
export function createContactHistoryRouter(): Router {
  const router = Router();
  router.use(authenticate);

  router.get('/', contactHistoryController.listFeed);
  router.get('/:id', contactHistoryController.get);
  router.patch('/:id', contactHistoryController.update);
  router.delete('/:id', contactHistoryController.remove);

  return router;
}

/** `/customers/:customerId/contact-history`: one customer's timeline. */
export function createCustomerContactHistoryRouter(): Router {
  // mergeParams exposes :customerId from the mount path to these handlers.
  const router = Router({ mergeParams: true });
  router.use(authenticate);

  router.get('/', contactHistoryController.listForCustomer);
  router.post('/', contactHistoryController.create);

  return router;
}
