import express from 'express';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { AppError } from '../../src/errors/AppError.js';
import { httpLogger } from '../../src/lib/logger.js';
import { errorHandler } from '../../src/middleware/errorHandler.js';
import { handler } from '../../src/http/validation.js';
import { ok } from '../../src/http/respond.js';

/** A tiny app exercising the validation wrapper and error handler in isolation. */
function buildApp() {
  const app = express();
  app.use(httpLogger);
  app.use(express.json());

  app.post(
    '/items/:id',
    handler(
      {
        params: z.object({ id: z.uuid() }),
        query: z.object({ notify: z.stringbool().default(false) }),
        body: z.object({ name: z.string().trim().min(1), quantity: z.number().int().positive() }),
      },
      ({ params, query, body }, _req, res) => {
        ok(res, { id: params.id, notify: query.notify, ...body });
      },
    ),
  );

  app.get(
    '/boom',
    handler({}, () => {
      throw new Error('database password is hunter2');
    }),
  );

  app.get(
    '/forbidden',
    handler({}, () => {
      throw AppError.forbidden();
    }),
  );

  app.use(errorHandler);
  return app;
}

const app = buildApp();
const validId = '01937b8e-1c2d-7a3b-8c4d-5e6f7a8b9c0d';

describe('handler() request validation', () => {
  it('passes parsed, typed input to the controller', async () => {
    const res = await request(app)
      .post(`/items/${validId}?notify=true`)
      .send({ name: '  Widget  ', quantity: 3 });

    expect(res.status).toBe(200);
    expect(res.body.data).toEqual({ id: validId, notify: true, name: 'Widget', quantity: 3 });
  });

  it('strips fields not declared in the schema (mass-assignment protection)', async () => {
    const res = await request(app)
      .post(`/items/${validId}`)
      .send({ name: 'Widget', quantity: 1, userId: 'someone-else', isAdmin: true });

    expect(res.status).toBe(200);
    expect(res.body.data).not.toHaveProperty('userId');
    expect(res.body.data).not.toHaveProperty('isAdmin');
  });

  it('reports every invalid part of the request together', async () => {
    const res = await request(app)
      .post('/items/not-a-uuid?notify=maybe')
      .send({ name: '', quantity: -1 });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    const paths = res.body.error.details.map((issue: { path: string }) => issue.path);
    expect(paths).toEqual(
      expect.arrayContaining(['params.id', 'query.notify', 'body.name', 'body.quantity']),
    );
  });

  it('treats a missing body as an empty object', async () => {
    const res = await request(app).post(`/items/${validId}`);

    expect(res.status).toBe(400);
    expect(res.body.error.details).toEqual(
      expect.arrayContaining([expect.objectContaining({ path: 'body.name' })]),
    );
  });
});

describe('errorHandler', () => {
  it('hides internal error details behind a generic 500', async () => {
    const res = await request(app).get('/boom');

    expect(res.status).toBe(500);
    expect(res.body.error).toEqual({
      code: 'INTERNAL_ERROR',
      message: 'Something went wrong',
      requestId: expect.any(String),
    });
    expect(JSON.stringify(res.body)).not.toContain('hunter2');
  });

  it('passes AppErrors through with their status and code', async () => {
    const res = await request(app).get('/forbidden');

    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('FORBIDDEN');
  });
});
