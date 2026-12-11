import { created, noContent, ok } from '../../http/respond.js';
import { idParamsSchema } from '../../http/schemas.js';
import { handler } from '../../http/validation.js';
import { requireAuth } from '../../middleware/authenticate.js';
import {
  createReminderBodySchema,
  customerIdParamsSchema,
  reminderCountsQuerySchema,
  reminderListQuerySchema,
  updateReminderBodySchema,
} from './reminder.schemas.js';
import { reminderService } from './reminder.service.js';

export const list = handler({ query: reminderListQuerySchema }, async ({ query }, req, res) => {
  const { items, meta } = await reminderService.list(requireAuth(req).userId, query);
  ok(res, items, { meta });
});

export const counts = handler({ query: reminderCountsQuerySchema }, async ({ query }, req, res) => {
  ok(res, await reminderService.counts(requireAuth(req).userId, query.customerId));
});

export const create = handler(
  { params: customerIdParamsSchema, body: createReminderBodySchema },
  async ({ params, body }, req, res) => {
    created(res, await reminderService.create(requireAuth(req).userId, params.customerId, body));
  },
);

export const get = handler({ params: idParamsSchema }, async ({ params }, req, res) => {
  ok(res, await reminderService.get(requireAuth(req).userId, params.id));
});

export const update = handler(
  { params: idParamsSchema, body: updateReminderBodySchema },
  async ({ params, body }, req, res) => {
    ok(res, await reminderService.update(requireAuth(req).userId, params.id, body));
  },
);

export const remove = handler({ params: idParamsSchema }, async ({ params }, req, res) => {
  await reminderService.remove(requireAuth(req).userId, params.id);
  noContent(res);
});
