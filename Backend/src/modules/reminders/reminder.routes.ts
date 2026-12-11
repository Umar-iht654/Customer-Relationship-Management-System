import { Router } from 'express';
import { authenticate } from '../../middleware/authenticate.js';
import * as reminderController from './reminder.controller.js';

/** `/reminders`: lists across customers, counts, and individual reminders. */
export function createReminderRouter(): Router {
  const router = Router();
  router.use(authenticate);

  router.get('/', reminderController.list);
  // Before /:id, so "counts" isn't read as an id.
  router.get('/counts', reminderController.counts);
  router.get('/:id', reminderController.get);
  router.patch('/:id', reminderController.update);
  router.delete('/:id', reminderController.remove);

  return router;
}

/** `/customers/:customerId/reminders`: adding a reminder to a customer. */
export function createCustomerReminderRouter(): Router {
  // mergeParams exposes :customerId from the mount path to these handlers.
  const router = Router({ mergeParams: true });
  router.use(authenticate);

  router.post('/', reminderController.create);

  return router;
}
