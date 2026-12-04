// Generated /api/cmd and /api/q routes (SDD §12.2).
import request from 'supertest';
import { v7 as uuidv7 } from 'uuid';
import { beforeAll, describe, expect, it } from 'vitest';

import './fixtures/testCommands.js';
import { createApp } from '../src/app.js';
import { prisma } from '../src/db/prisma.js';

import type { Express } from 'express';

const ORIGIN = 'http://localhost:3000';
const PASSWORD = 'correct horse battery';

let app: Express;
let cookie: string;
let orgId: string;
let foreignOrgId: string;

async function signedInUser(a: Express): Promise<{ cookie: string; userId: string }> {
  const email = `http-${uuidv7()}@test.local`;
  await request(a)
    .post('/api/auth/sign-up/email')
    .set('Origin', ORIGIN)
    .send({ name: 'Http', email, password: PASSWORD });
  const res = await request(a)
    .post('/api/auth/sign-in/email')
    .set('Origin', ORIGIN)
    .send({ email, password: PASSWORD });
  const raw = res.headers['set-cookie'] as unknown;
  const list = Array.isArray(raw) ? (raw as string[]) : [];
  const user = await prisma.user.findUniqueOrThrow({ where: { email } });
  return { cookie: list.map((c) => c.split(';')[0]).join('; '), userId: user.id };
}

async function makeOrg(
  createdBy: string,
  member?: { userId: string; roles: ('COLLECTOR' | 'QA_MANAGER')[] },
) {
  const id = uuidv7();
  await prisma.organization.create({
    data: { id, slug: `o-${id}`, name: 'Org', kinds: ['COLLECTOR'], createdBy },
  });
  if (member)
    await prisma.membership.create({
      data: { id: uuidv7(), orgId: id, userId: member.userId, roles: member.roles },
    });
  return id;
}

function cmd(name: string, body: unknown, headers: Record<string, string> = {}) {
  const req = request(app).post(`/api/cmd/${name}`).set('Origin', ORIGIN).set('Cookie', cookie);
  for (const [k, v] of Object.entries(headers)) void req.set(k, v);
  return req.send(body as object);
}

beforeAll(async () => {
  app = createApp();
  const u = await signedInUser(app);
  cookie = u.cookie;
  orgId = await makeOrg(u.userId, { userId: u.userId, roles: ['COLLECTOR'] });
  foreignOrgId = await makeOrg(u.userId); // exists, but the user isn't a member
});

describe('POST /api/cmd/:name', () => {
  it('401 without a session', async () => {
    const res = await request(app)
      .post('/api/cmd/test.echo')
      .set('Origin', ORIGIN)
      .send({ message: 'x' });
    expect(res.status).toBe(401);
    expect(res.body).toMatchObject({ ok: false, error: { code: 'E_UNAUTHENTICATED' } });
  });

  it('404 for an unknown command', async () => {
    const res = await cmd('test.nope', {}, { 'X-Org-Id': orgId, 'Idempotency-Key': uuidv7() });
    expect(res.status).toBe(404);
  });

  it('400 when a WRITE has no Idempotency-Key, or a malformed one', async () => {
    const missing = await cmd('test.echo', { message: 'x' }, { 'X-Org-Id': orgId });
    expect(missing.status).toBe(400);
    expect(missing.body).toMatchObject({
      error: { code: 'E_VALIDATION', field: 'Idempotency-Key' },
    });

    const bad = await cmd(
      'test.echo',
      { message: 'x' },
      { 'X-Org-Id': orgId, 'Idempotency-Key': 'nope' },
    );
    expect(bad.status).toBe(400);
  });

  it('403 without X-Org-Id, with a malformed one, or for an org the user is not in', async () => {
    const cases: Record<string, string>[] = [
      {},
      { 'X-Org-Id': 'not-a-uuid' },
      { 'X-Org-Id': foreignOrgId },
    ];
    for (const headers of cases) {
      const res = await cmd(
        'test.echo',
        { message: 'x' },
        { ...headers, 'Idempotency-Key': uuidv7() },
      );
      expect(res.status).toBe(403);
      expect(res.body).toMatchObject({ error: { code: 'E_FORBIDDEN' } });
    }
  });

  it('400 E_VALIDATION with details for a bad body', async () => {
    const res = await cmd(
      'test.echo',
      { message: '' },
      { 'X-Org-Id': orgId, 'Idempotency-Key': uuidv7() },
    );
    expect(res.status).toBe(400);
    expect(res.body).toMatchObject({ ok: false, error: { code: 'E_VALIDATION' } });
  });

  it('runs the command with via=UI and replays it for the same key', async () => {
    const key = uuidv7();
    const first = await cmd(
      'test.echo',
      { message: 'hello', entities: 2 },
      { 'X-Org-Id': orgId, 'Idempotency-Key': key },
    );
    expect(first.status).toBe(200);
    expect(first.body).toMatchObject({
      ok: true,
      data: { message: 'hello' },
      receipt: { command: 'test.echo' },
    });
    const ids = (first.body as { receipt: { auditIds: string[] } }).receipt.auditIds;
    expect(ids).toHaveLength(2);
    const row = await prisma.auditEvent.findFirstOrThrow({ where: { id: BigInt(ids[0] ?? '0') } });
    expect(row).toMatchObject({
      via: 'UI',
      orgId,
      requestId: first.headers['x-request-id'] as string,
    });

    const replay = await cmd(
      'test.echo',
      { message: 'hello', entities: 2 },
      { 'X-Org-Id': orgId, 'Idempotency-Key': key },
    );
    expect(replay.body).toEqual(first.body);

    const mismatch = await cmd(
      'test.echo',
      { message: 'changed' },
      { 'X-Org-Id': orgId, 'Idempotency-Key': key },
    );
    expect(mismatch.status).toBe(409);
    expect(mismatch.body).toMatchObject({ error: { code: 'E_IDEMPOTENCY_MISMATCH' } });
  });

  it('DRAFT commands run without an Idempotency-Key', async () => {
    const res = await cmd('test.draft', { note: 'n' }, { 'X-Org-Id': orgId });
    expect(res.status).toBe(200);
  });

  it('USER-scoped commands need no X-Org-Id', async () => {
    const res = await cmd('test.userScoped', {}, { 'Idempotency-Key': uuidv7() });
    expect(res.status).toBe(200);
  });
});

describe('GET|POST /api/q/:name', () => {
  it('401 without a session', async () => {
    expect((await request(app).get('/api/q/test.ping')).status).toBe(401);
  });

  it('coerces query-string input on GET and reads the body on POST', async () => {
    const get = await request(app)
      .get('/api/q/test.ping?n=4')
      .set('Cookie', cookie)
      .set('X-Org-Id', orgId);
    expect(get.status).toBe(200);
    expect(get.body).toEqual({ ok: true, data: { pong: 8, orgId } });

    const post = await request(app)
      .post('/api/q/test.ping')
      .set('Origin', ORIGIN)
      .set('Cookie', cookie)
      .set('X-Org-Id', orgId)
      .send({ n: 5 });
    expect(post.body).toEqual({ ok: true, data: { pong: 10, orgId } });
  });
});

describe('command rate limit (SDD §17)', () => {
  it('allows 60 commands per minute per user, then 429', async () => {
    const fresh = createApp();
    const u = await signedInUser(fresh);
    const org = await makeOrg(u.userId, { userId: u.userId, roles: ['COLLECTOR'] });
    const send = () =>
      request(fresh)
        .post('/api/cmd/test.draft')
        .set('Origin', ORIGIN)
        .set('Cookie', u.cookie)
        .set('X-Org-Id', org)
        .send({ note: 'n' });

    for (let i = 0; i < 60; i++) expect((await send()).status).toBe(200);
    const res = await send();
    expect(res.status).toBe(429);
    expect(res.body).toMatchObject({ error: { code: 'E_RATE_LIMITED' } });
  });
});
