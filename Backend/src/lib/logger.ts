import { randomUUID } from 'node:crypto';
import { pino } from 'pino';
import { pinoHttp } from 'pino-http';
import { env } from '../config/env.js';

export const logger = pino({
  level: env.LOG_LEVEL,
  // Never write credentials or tokens to the logs.
  redact: {
    paths: [
      'req.headers.authorization',
      'req.headers.cookie',
      'res.headers["set-cookie"]',
      '*.password',
      '*.passwordHash',
      '*.accessToken',
      '*.refreshToken',
    ],
    censor: '[REDACTED]',
  },
  ...(env.NODE_ENV === 'development' && {
    transport: {
      target: 'pino-pretty',
      options: { translateTime: 'SYS:HH:MM:ss', ignore: 'pid,hostname' },
    },
  }),
});

/**
 * Access-log fields for a request. The query string is left out: it can hold customer
 * search terms and email addresses (`?q=`, `?email=`), which don't belong in logs.
 */
export function serializeRequest(req: { id: string; method: string; url: string }) {
  return { id: req.id, method: req.method, path: req.url.split('?')[0] };
}

// Accept a caller-supplied request id only if it looks safe to echo back and log.
const REQUEST_ID_PATTERN = /^[\w-]{1,64}$/;

/** Per-request logger (`req.log`) plus a request id (`req.id`, `X-Request-Id` header). */
export const httpLogger = pinoHttp({
  logger,
  genReqId: (req, res) => {
    const incoming = req.headers['x-request-id'];
    const id =
      typeof incoming === 'string' && REQUEST_ID_PATTERN.test(incoming) ? incoming : randomUUID();
    res.setHeader('X-Request-Id', id);
    return id;
  },
  customLogLevel: (_req, res, err) => {
    if (err || res.statusCode >= 500) return 'error';
    if (res.statusCode >= 400) return 'warn';
    return 'info';
  },
  // Keep access logs small: method, url and id are enough to trace a request.
  serializers: {
    req: serializeRequest,
    res: (res: { statusCode: number }) => ({ statusCode: res.statusCode }),
  },
});
