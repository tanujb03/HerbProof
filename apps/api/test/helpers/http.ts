// HTTP test helpers: real sign-up/sign-in, then command/query calls with the right headers.
import request from 'supertest';
import { v7 as uuidv7 } from 'uuid';

import { createApp } from '../../src/app.js';
import { prisma } from '../../src/db/prisma.js';

import type { Express } from 'express';

export const ORIGIN = 'http://localhost:3000';
export const PASSWORD = 'correct horse battery';

export interface TestUser {
  userId: string;
  email: string;
  cookie: string;
}

/**
 * Signs up and in through a fresh app instance: the real 5/min/IP sign-in limiter would otherwise
 * trip after five users in one file. Sessions live in Postgres, so the cookie works on any instance.
 * Fails loudly if either step doesn't succeed (an empty cookie would surface later as a vague 401).
 */
export async function signUpAndIn(
  _app: Express,
  name = 'Test User',
  email?: string,
): Promise<TestUser> {
  const app = createApp();
  const addr = email ?? `u-${uuidv7()}@test.local`;
  const up = await request(app)
    .post('/api/auth/sign-up/email')
    .set('Origin', ORIGIN)
    .send({ name, email: addr, password: PASSWORD });
  if (up.status !== 200) {
    throw new Error(`sign-up failed: ${String(up.status)} ${JSON.stringify(up.body)}`);
  }
  const res = await request(app)
    .post('/api/auth/sign-in/email')
    .set('Origin', ORIGIN)
    .send({ email: addr, password: PASSWORD });
  const raw = res.headers['set-cookie'] as unknown;
  const list = Array.isArray(raw) ? (raw as string[]) : [];
  if (res.status !== 200 || list.length === 0) {
    throw new Error(`sign-in failed: ${String(res.status)} ${JSON.stringify(res.body)}`);
  }
  const user = await prisma.user.findUniqueOrThrow({ where: { email: addr } });
  return { userId: user.id, email: addr, cookie: list.map((c) => c.split(';')[0]).join('; ') };
}

export interface ApiOk<T> {
  ok: true;
  data: T;
  receipt?: { command: string; auditIds: string[]; at: string };
}

export function client(app: Express, user: TestUser) {
  return {
    cmd(name: string, body: unknown, orgId?: string, key: string = uuidv7()) {
      const req = request(app)
        .post(`/api/cmd/${name}`)
        .set('Origin', ORIGIN)
        .set('Cookie', user.cookie)
        .set('Idempotency-Key', key);
      if (orgId) void req.set('X-Org-Id', orgId);
      return req.send(body as object);
    },
    query(name: string, params: Record<string, string> = {}, orgId?: string) {
      const req = request(app).get(`/api/q/${name}`).query(params).set('Cookie', user.cookie);
      if (orgId) void req.set('X-Org-Id', orgId);
      return req;
    },
  };
}

export function errorCode(res: request.Response): string | undefined {
  return (res.body as { error?: { code?: string } }).error?.code;
}
