import { created, noContent, ok } from '../../http/respond.js';
import { idParamsSchema } from '../../http/schemas.js';
import { handler } from '../../http/validation.js';
import { requireAuth } from '../../middleware/authenticate.js';
import {
  createCustomerBodySchema,
  listCustomersQuerySchema,
  updateCustomerBodySchema,
} from './customer.schemas.js';
import { customerService } from './customer.service.js';

export const list = handler({ query: listCustomersQuerySchema }, async ({ query }, req, res) => {
  const { items, meta } = await customerService.list(requireAuth(req).userId, query);
  ok(res, items, { meta });
});

export const get = handler({ params: idParamsSchema }, async ({ params }, req, res) => {
  ok(res, await customerService.get(requireAuth(req).userId, params.id));
});

export const create = handler({ body: createCustomerBodySchema }, async ({ body }, req, res) => {
  const { customer, warnings } = await customerService.create(requireAuth(req).userId, body);
  created(res, customer, { warnings });
});

export const update = handler(
  { params: idParamsSchema, body: updateCustomerBodySchema },
  async ({ params, body }, req, res) => {
    const { customer, warnings } = await customerService.update(
      requireAuth(req).userId,
      params.id,
      body,
    );
    ok(res, customer, { warnings });
  },
);

export const remove = handler({ params: idParamsSchema }, async ({ params }, req, res) => {
  await customerService.remove(requireAuth(req).userId, params.id);
  noContent(res);
});

export const restore = handler({ params: idParamsSchema }, async ({ params }, req, res) => {
  const { customer, warnings } = await customerService.restore(requireAuth(req).userId, params.id);
  ok(res, customer, { warnings });
});
