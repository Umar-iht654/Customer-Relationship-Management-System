import { AppError } from '../../errors/AppError.js';
import { handler } from '../../http/validation.js';
import { ok } from '../../http/respond.js';
import { healthService } from './health.service.js';

/** Liveness: the process is up and serving requests. */
export const live = handler({}, (_input, _req, res) => {
  ok(res, { status: 'ok' });
});

/** Readiness: the API can reach its database. */
export const ready = handler({}, async (_input, _req, res) => {
  if (!(await healthService.isDatabaseReachable())) {
    throw new AppError(503, 'SERVICE_UNAVAILABLE', 'Database is unavailable');
  }
  ok(res, { status: 'ok', database: 'up' });
});
