import { ok } from '../../http/respond.js';
import { handler } from '../../http/validation.js';
import { requireAuth } from '../../middleware/authenticate.js';
import {
  activityQuerySchema,
  contactStatsQuerySchema,
  customerStatsQuerySchema,
} from './dashboard.schemas.js';
import { dashboardService } from './dashboard.service.js';

export const customerStats = handler(
  { query: customerStatsQuerySchema },
  async ({ query }, req, res) => {
    ok(res, await dashboardService.customerStats(requireAuth(req).userId, query.period));
  },
);

export const contactStats = handler(
  { query: contactStatsQuerySchema },
  async ({ query }, req, res) => {
    ok(res, await dashboardService.contactStats(requireAuth(req).userId, query));
  },
);

export const activity = handler({ query: activityQuerySchema }, async ({ query }, req, res) => {
  ok(res, await dashboardService.recentActivity(requireAuth(req).userId, query.limit));
});
