import request from 'supertest';
import { describe, expect, it } from 'vitest';

import { createApp } from '../src/app.js';

interface HealthBody {
  ok: boolean;
  uptime: number;
}

interface ErrorBody {
  ok: false;
  error: { code: string; message: string };
}

const UUID_V7 = /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

describe('GET /api/health', () => {
  const app = createApp();

  it('returns 200 with ok and uptime, and an X-Request-Id', async () => {
    const res = await request(app).get('/api/health');

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ ok: true });
    expect(typeof (res.body as HealthBody).uptime).toBe('number');
    expect(res.headers['x-request-id']).toMatch(UUID_V7);
  });

  it('gives each request its own id', async () => {
    const a = await request(app).get('/api/health');
    const b = await request(app).get('/api/health');
    expect(a.headers['x-request-id']).not.toBe(b.headers['x-request-id']);
  });
});

describe('error shape', () => {
  const app = createApp();

  it('returns E_NOT_FOUND for unknown routes', async () => {
    const res = await request(app).get('/api/does-not-exist');
    expect(res.status).toBe(404);
    expect(res.body).toEqual({ ok: false, error: { code: 'E_NOT_FOUND', message: 'Not found.' } });
  });

  it('returns E_VALIDATION for malformed JSON, without a stack', async () => {
    const res = await request(app)
      .post('/api/health')
      .set('Origin', 'http://localhost:3000')
      .set('Content-Type', 'application/json')
      .send('{"broken":');
    expect(res.status).toBe(400);
    expect((res.body as ErrorBody).error.code).toBe('E_VALIDATION');
    expect(JSON.stringify(res.body)).not.toContain('at ');
  });
});
