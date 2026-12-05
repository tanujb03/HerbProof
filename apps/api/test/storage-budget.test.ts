// Evidence storage budget: global 400 MB, per-org 50 MB, one shared sandbox pool (ADR-0006, SDD §17).
import request from 'supertest';
import { v7 as uuidv7 } from 'uuid';
import { beforeEach, describe, expect, it } from 'vitest';

import { createApp } from '../src/app.js';
import {
  GLOBAL_SCOPE,
  SANDBOX_SCOPE,
  orgScope,
  releaseStorage,
  storageLimits,
} from '../src/core/storage/budget.js';
import { prisma } from '../src/db/prisma.js';
import { withTx } from '../src/db/tx.js';

import { ORIGIN, signUpAndIn, type ApiOk, type TestUser } from './helpers/http.js';

import type { Express } from 'express';

let app: Express;
const LIMITS = storageLimits();

beforeEach(() => {
  app = createApp();
});

const png = (size: number) => {
  const b = Buffer.alloc(size, 0x22);
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]).copy(b);
  return b;
};

interface Org {
  user: TestUser;
  orgId: string;
  siteId: string;
}

async function org(name: string, sandbox = false): Promise<Org> {
  const user = await signUpAndIn(app, name);
  const res = await request(app)
    .post('/api/cmd/org.create')
    .set('Origin', ORIGIN)
    .set('Cookie', user.cookie)
    .set('Idempotency-Key', uuidv7())
    .send({ name, kinds: ['COLLECTOR'] });
  const orgId = (res.body as ApiOk<{ org: { id: string } }>).data.org.id;
  if (sandbox)
    await prisma.organization.update({ where: { id: orgId }, data: { isSandbox: true } });
  const site = await prisma.site.create({
    data: {
      id: uuidv7(),
      orgId,
      name: 'S',
      type: 'WILD',
      district: 'Nashik',
      state: 'Maharashtra',
    },
  });
  return { user, orgId, siteId: site.id };
}

function upload(o: Org, size: number) {
  return request(app)
    .post('/api/evidence')
    .set('Origin', ORIGIN)
    .set('Cookie', o.user.cookie)
    .set('X-Org-Id', o.orgId)
    .set('Idempotency-Key', uuidv7())
    .field('linkedType', 'SITE')
    .field('linkedId', o.siteId)
    .attach('file', png(size), 'f.png');
}

const counter = async (scope: string) =>
  (await prisma.storageCounter.findUnique({ where: { scope } }))?.bytes ?? 0n;
const setCounter = (scope: string, bytes: number) =>
  prisma.storageCounter.upsert({
    where: { scope },
    create: { scope, bytes: BigInt(bytes) },
    update: { bytes: BigInt(bytes) },
  });
const code = (res: request.Response) => (res.body as { error?: { code: string } }).error?.code;

describe('storage.usage', () => {
  it('reports the pool, this org, and the global budget', async () => {
    const o = await org('Usage Co');
    expect((await upload(o, 2000)).status).toBe(200);
    const res = await request(app)
      .get('/api/q/storage.usage')
      .set('Cookie', o.user.cookie)
      .set('X-Org-Id', o.orgId);
    expect(res.body).toMatchObject({
      ok: true,
      data: {
        pool: 'ORG',
        poolUsedBytes: 2000,
        poolLimitBytes: 50 * 1024 * 1024,
        orgFilesBytes: 2000,
        globalLimitBytes: 400 * 1024 * 1024,
      },
    });
    expect(
      (res.body as ApiOk<{ globalUsedBytes: number }>).data.globalUsedBytes,
    ).toBeGreaterThanOrEqual(2000);
  });
});

describe('per-org quota', () => {
  it('refuses an upload that would pass 50 MB with E_ORG_QUOTA and leaves nothing behind', async () => {
    const o = await org('Quota Co');
    await setCounter(orgScope(o.orgId), LIMITS.orgBytes - 1000);
    const globalBefore = await counter(GLOBAL_SCOPE);
    const rowsBefore = await prisma.evidence.count();

    const res = await upload(o, 2000);
    expect(res.status).toBe(422);
    expect(code(res)).toBe('E_ORG_QUOTA');
    expect((res.body as { error: { message: string } }).error.message).toContain('50 MB');

    expect(await counter(orgScope(o.orgId))).toBe(BigInt(LIMITS.orgBytes - 1000)); // rolled back
    expect(await counter(GLOBAL_SCOPE)).toBe(globalBefore);
    expect(await prisma.evidence.count()).toBe(rowsBefore);

    expect((await upload(o, 1000)).status).toBe(200); // exactly reaching the quota is allowed
  });

  it('race: two concurrent uploads that only fit one at a time → exactly one succeeds', async () => {
    const o = await org('Race Co');
    await setCounter(orgScope(o.orgId), LIMITS.orgBytes - 3000);
    const results = await Promise.all([upload(o, 2000), upload(o, 2000)]);
    expect(results.map((r) => r.status).sort()).toEqual([200, 422]);
    expect(results.map(code).filter(Boolean)).toEqual(['E_ORG_QUOTA']);
    expect(await counter(orgScope(o.orgId))).toBe(BigInt(LIMITS.orgBytes - 1000));
    expect(await prisma.evidence.count({ where: { orgId: o.orgId } })).toBe(1);
  });
});

describe('sandbox pool', () => {
  it('all sandbox orgs share one 100 MB pool', async () => {
    const a = await org('Sandbox A', true);
    const b = await org('Sandbox B', true);
    await setCounter(SANDBOX_SCOPE, LIMITS.sandboxBytes - 3000);
    expect((await upload(a, 2000)).status).toBe(200);
    const res = await upload(b, 2000);
    expect(code(res)).toBe('E_ORG_QUOTA');
    expect((res.body as { error: { message: string } }).error.message).toMatch(/sandbox/i);
    await setCounter(SANDBOX_SCOPE, 0);
  });
});

describe('global budget', () => {
  it('race across two orgs near the 400 MB budget: one upload wins, the other gets E_STORAGE_FULL', async () => {
    const a = await org('Global A');
    const b = await org('Global B');
    const original = await counter(GLOBAL_SCOPE);
    await setCounter(GLOBAL_SCOPE, LIMITS.totalBytes - 3000);
    try {
      const results = await Promise.all([upload(a, 2000), upload(b, 2000)]);
      expect(results.map((r) => r.status).sort()).toEqual([200, 422]);
      expect(results.map(code).filter(Boolean)).toEqual(['E_STORAGE_FULL']);
      expect(await counter(GLOBAL_SCOPE)).toBe(BigInt(LIMITS.totalBytes - 1000));
      // The losing org's own counter was rolled back too.
      const orgTotals = await Promise.all([counter(orgScope(a.orgId)), counter(orgScope(b.orgId))]);
      expect(orgTotals.map(Number).sort((x, y) => x - y)).toEqual([0, 2000]);
    } finally {
      await setCounter(GLOBAL_SCOPE, Number(original));
    }
  });
});

describe('releaseStorage', () => {
  it('gives bytes back to GLOBAL and the pool, never below zero', async () => {
    const o = await org('Release Co');
    await setCounter(orgScope(o.orgId), 500);
    const globalBefore = await counter(GLOBAL_SCOPE);
    await withTx((tx) => releaseStorage(tx, { orgId: o.orgId, isSandbox: false }, 2000));
    expect(await counter(orgScope(o.orgId))).toBe(0n);
    expect(await counter(GLOBAL_SCOPE)).toBe(globalBefore > 2000n ? globalBefore - 2000n : 0n);
  });
});
