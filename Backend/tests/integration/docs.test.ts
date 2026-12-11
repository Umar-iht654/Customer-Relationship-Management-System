import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../../src/app.js';

const app = createApp();

describe('API documentation', () => {
  it('serves an OpenAPI 3.1 document describing the auth endpoints', async () => {
    const res = await request(app).get('/api/v1/openapi.json');

    expect(res.status).toBe(200);
    expect(res.body.openapi).toBe('3.1.0');
    expect(Object.keys(res.body.paths)).toEqual(
      expect.arrayContaining([
        '/auth/register',
        '/auth/login',
        '/auth/refresh',
        '/auth/logout',
        '/auth/logout-all',
        '/auth/me',
        '/auth/password',
        '/auth/sessions',
        '/auth/sessions/{sessionId}',
        '/customers',
        '/customers/{id}',
        '/customers/{id}/restore',
        '/customers/{customerId}/notes',
        '/notes/{id}',
        '/reminders',
        '/reminders/counts',
        '/reminders/{id}',
        '/customers/{customerId}/reminders',
        '/health',
        '/health/ready',
      ]),
    );
    expect(res.body.components.securitySchemes.bearerAuth).toMatchObject({ scheme: 'bearer' });
  });

  it('documents request bodies from the same schemas that validate them', async () => {
    const res = await request(app).get('/api/v1/openapi.json');
    const register = res.body.components.schemas.RegisterRequest;

    expect(register.required).toEqual(
      expect.arrayContaining(['name', 'businessName', 'email', 'password']),
    );
    expect(register.properties.password).toMatchObject({ minLength: 15, maxLength: 128 });
  });

  it('serves the interactive docs page', async () => {
    const res = await request(app).get('/api/v1/docs/');

    expect(res.status).toBe(200);
    expect(res.text).toContain('swagger-ui');
  });
});
