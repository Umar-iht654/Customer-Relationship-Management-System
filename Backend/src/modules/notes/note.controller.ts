import { created, noContent, ok } from '../../http/respond.js';
import { idParamsSchema } from '../../http/schemas.js';
import { handler } from '../../http/validation.js';
import { requireAuth } from '../../middleware/authenticate.js';
import {
  createNoteBodySchema,
  customerIdParamsSchema,
  noteListQuerySchema,
  updateNoteBodySchema,
} from './note.schemas.js';
import { noteService } from './note.service.js';

export const listForCustomer = handler(
  { params: customerIdParamsSchema, query: noteListQuerySchema },
  async ({ params, query }, req, res) => {
    const { items, meta } = await noteService.listForCustomer(
      requireAuth(req).userId,
      params.customerId,
      query,
    );
    ok(res, items, { meta });
  },
);

export const create = handler(
  { params: customerIdParamsSchema, body: createNoteBodySchema },
  async ({ params, body }, req, res) => {
    created(res, await noteService.create(requireAuth(req).userId, params.customerId, body));
  },
);

export const get = handler({ params: idParamsSchema }, async ({ params }, req, res) => {
  ok(res, await noteService.get(requireAuth(req).userId, params.id));
});

export const update = handler(
  { params: idParamsSchema, body: updateNoteBodySchema },
  async ({ params, body }, req, res) => {
    ok(res, await noteService.update(requireAuth(req).userId, params.id, body));
  },
);

export const remove = handler({ params: idParamsSchema }, async ({ params }, req, res) => {
  await noteService.remove(requireAuth(req).userId, params.id);
  noContent(res);
});
