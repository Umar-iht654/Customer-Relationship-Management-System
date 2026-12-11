import { Router } from 'express';
import { authenticate } from '../../middleware/authenticate.js';
import * as noteController from './note.controller.js';

/** `/notes/:id`: individual notes. */
export function createNoteRouter(): Router {
  const router = Router();
  router.use(authenticate);

  router.get('/:id', noteController.get);
  router.patch('/:id', noteController.update);
  router.delete('/:id', noteController.remove);

  return router;
}

/** `/customers/:customerId/notes`: one customer's notes. */
export function createCustomerNoteRouter(): Router {
  // mergeParams exposes :customerId from the mount path to these handlers.
  const router = Router({ mergeParams: true });
  router.use(authenticate);

  router.get('/', noteController.listForCustomer);
  router.post('/', noteController.create);

  return router;
}
