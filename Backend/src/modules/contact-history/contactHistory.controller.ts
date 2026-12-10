import { created, noContent, ok } from '../../http/respond.js';
import { idParamsSchema } from '../../http/schemas.js';
import { handler } from '../../http/validation.js';
import { requireAuth } from '../../middleware/authenticate.js';
import {
  activityFeedQuerySchema,
  createContactHistoryBodySchema,
  customerIdParamsSchema,
  customerTimelineQuerySchema,
  updateContactHistoryBodySchema,
} from './contactHistory.schemas.js';
import { contactHistoryService } from './contactHistory.service.js';

export const listFeed = handler({ query: activityFeedQuerySchema }, async ({ query }, req, res) => {
  const { items, meta } = await contactHistoryService.list(requireAuth(req).userId, query);
  ok(res, items, { meta });
});

export const listForCustomer = handler(
  { params: customerIdParamsSchema, query: customerTimelineQuerySchema },
  async ({ params, query }, req, res) => {
    const { items, meta } = await contactHistoryService.listForCustomer(
      requireAuth(req).userId,
      params.customerId,
      query,
    );
    ok(res, items, { meta });
  },
);

export const create = handler(
  { params: customerIdParamsSchema, body: createContactHistoryBodySchema },
  async ({ params, body }, req, res) => {
    created(
      res,
      await contactHistoryService.create(requireAuth(req).userId, params.customerId, body),
    );
  },
);

export const get = handler({ params: idParamsSchema }, async ({ params }, req, res) => {
  ok(res, await contactHistoryService.get(requireAuth(req).userId, params.id));
});

export const update = handler(
  { params: idParamsSchema, body: updateContactHistoryBodySchema },
  async ({ params, body }, req, res) => {
    ok(res, await contactHistoryService.update(requireAuth(req).userId, params.id, body));
  },
);

export const remove = handler({ params: idParamsSchema }, async ({ params }, req, res) => {
  await contactHistoryService.remove(requireAuth(req).userId, params.id);
  noContent(res);
});
