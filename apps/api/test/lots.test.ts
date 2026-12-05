// Lots: draft → submit → amend; codes; list/get/history (SDD §9.2, §10, R3, R6).
import { v7 as uuidv7 } from 'uuid';
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { todayInIndia } from '@herbproof/shared';

import { createApp } from '../src/app.js';
import { prisma } from '../src/db/prisma.js';

import { client, errorCode, signUpAndIn, type ApiOk, type TestUser } from './helpers/http.js';

import type { Express } from 'express';

interface Lot {
  id: string;
  code: string | null;
  status: string;
  qtyG: string;
  qtyKg: string;
  initialQtyG: string;
  rowVersion: number;
  harvestDate: string | null;
  siteId?: string;
  alert: string;
}

let app: Express;
let asha: TestUser;
let orgId: string;
let materialId: string;
let siteId: string;

beforeEach(() => {
  app = createApp(); // fresh limiter per test (60 commands/min/user)
});

beforeAll(async () => {
  app = createApp();
  asha = await signUpAndIn(app, 'Asha Collector');
  orgId = (
    (await client(app, asha).cmd('org.create', { name: 'Collector A', kinds: ['COLLECTOR'] }))
      .body as ApiOk<{ org: { id: string } }>
  ).data.org.id;
  materialId = (
    await prisma.material.create({
      data: {
        id: uuidv7(),
        botanicalName: `Withania lotsii${uuidv7().slice(-6)}`,
        plantPart: 'ROOT',
        commonNames: ['Ashwagandha'],
      },
    })
  ).id;
  const site = await client(app, asha).cmd(
    'site.create',
    { name: 'Nashik', type: 'WILD', district: 'Nashik', state: 'Maharashtra' },
    orgId,
  );
  siteId = (site.body as ApiOk<{ id: string }>).data.id;
});

// eslint-disable-next-line @typescript-eslint/no-unnecessary-type-parameters -- typed accessor for test responses
const data = <T>(res: { status: number; body: unknown }): T => {
  expect(res.status, JSON.stringify(res.body)).toBe(200);
  return (res.body as ApiOk<T>).data;
};

const draftBody = (over: Record<string, unknown> = {}) => ({
  materialId,
  form: 'FRESH',
  qtyKg: '120.5',
  siteId,
  harvestDate: '2026-11-20',
  collectorNames: ['Asha', 'Lata'],
  ...over,
});

async function draft(over: Record<string, unknown> = {}): Promise<Lot> {
  return data<Lot>(await client(app, asha).cmd('lot.createDraft', draftBody(over), orgId));
}

async function submit(lot: Lot, over: Record<string, unknown> = {}) {
  return client(app, asha).cmd(
    'lot.submit',
    {
      lotId: lot.id,
      expectedRowVersion: lot.rowVersion,
      qtyKg: lot.qtyKg,
      materialId,
      siteId,
      harvestDate: lot.harvestDate,
      ...over,
    },
    orgId,
  );
}

describe('draft', () => {
  it('stores integer grams and returns qtyG (string) + qtyKg (3 decimals); no code yet', async () => {
    const lot = await draft();
    expect(lot).toMatchObject({
      code: null,
      status: 'DRAFT',
      qtyG: '120500',
      qtyKg: '120.500',
      initialQtyG: '120500',
    });
  });

  it('rejects a harvest date in the future (Asia/Kolkata) and accepts today', async () => {
    const today = todayInIndia();
    const tomorrow = new Date(Date.parse(`${today}T00:00:00Z`) + 86_400_000)
      .toISOString()
      .slice(0, 10);
    expect(
      (await client(app, asha).cmd('lot.createDraft', draftBody({ harvestDate: tomorrow }), orgId))
        .status,
    ).toBe(400);
    expect(
      (await client(app, asha).cmd('lot.createDraft', draftBody({ harvestDate: today }), orgId))
        .status,
    ).toBe(200);
  });

  it('rejects zero, negative and over-precise quantities', async () => {
    for (const qtyKg of ['0', '-1', '1.2345', '1e3']) {
      expect(
        (await client(app, asha).cmd('lot.createDraft', draftBody({ qtyKg }), orgId)).status,
        qtyKg,
      ).toBe(400);
    }
  });

  it('updateDraft needs the current rowVersion (optimistic concurrency)', async () => {
    const lot = await draft();
    const ok = data<Lot>(
      await client(app, asha).cmd(
        'lot.updateDraft',
        { lotId: lot.id, expectedRowVersion: lot.rowVersion, qtyKg: '100' },
        orgId,
      ),
    );
    expect(ok).toMatchObject({ qtyG: '100000', rowVersion: lot.rowVersion + 1 });
    const stale = await client(app, asha).cmd(
      'lot.updateDraft',
      { lotId: lot.id, expectedRowVersion: lot.rowVersion, qtyKg: '90' },
      orgId,
    );
    expect(errorCode(stale)).toBe('E_CONFLICT_VERSION');
  });

  it('discardDraft deletes the draft and keeps an audit record of it', async () => {
    const lot = await draft();
    data(await client(app, asha).cmd('lot.discardDraft', { lotId: lot.id }, orgId));
    expect(await prisma.lot.count({ where: { id: lot.id } })).toBe(0);
    const audit = await prisma.auditEvent.findFirstOrThrow({
      where: { command: 'lot.discardDraft', entityId: lot.id },
    });
    expect(audit.before).toMatchObject({ qtyG: '120500' });
  });
});

describe('submit', () => {
  it('assigns LOT-YYYY-NNNNNN, sets ACTIVE + submittedAt, and writes a CREATE operation as lineage root', async () => {
    const lot = await draft();
    const res = data<Lot & { operationId: string; submittedAt: string }>(await submit(lot));
    expect(res.code).toMatch(new RegExp(`^LOT-${todayInIndia().slice(0, 4)}-\\d{6}$`));
    expect(res).toMatchObject({ status: 'ACTIVE', qtyG: '120500', initialQtyG: '120500' });
    expect(res.submittedAt).toBeTruthy();

    const op = await prisma.operation.findUniqueOrThrow({
      where: { id: res.operationId },
      include: { outputs: true, inputs: true },
    });
    expect(op.type).toBe('CREATE');
    expect(op.inputs).toHaveLength(0);
    expect(op.outputs).toEqual([expect.objectContaining({ lotId: lot.id, qtyG: 120_500n })]);

    const audits = await prisma.auditEvent.findMany({
      where: { command: 'lot.submit', entityId: { in: [lot.id, res.operationId] } },
    });
    expect(audits.map((a) => a.entityType).sort()).toEqual(['LOT', 'OPERATION']);
  });

  it('refuses when the confirmed values differ from the stored draft', async () => {
    const lot = await draft();
    for (const over of [
      { qtyKg: '120.4' },
      { harvestDate: '2026-11-19' },
      { expectedRowVersion: lot.rowVersion + 1 },
    ]) {
      expect(errorCode(await submit(lot, over)), JSON.stringify(over)).toBe('E_CONFLICT_VERSION');
    }
    expect((await prisma.lot.findUniqueOrThrow({ where: { id: lot.id } })).status).toBe('DRAFT');
  });

  it('10 parallel submits get 10 unique, consecutive codes', async () => {
    const drafts = await Promise.all(Array.from({ length: 10 }, () => draft()));
    const results = await Promise.all(drafts.map((d) => submit(d)));
    const codes = results.map((r) => data<Lot>(r).code ?? '');
    expect(new Set(codes).size).toBe(10);
    const nums = codes.map((c) => Number(c.slice(-6))).sort((a, b) => a - b);
    expect((nums.at(-1) ?? 0) - (nums[0] ?? 0)).toBe(9);
  });

  it('R3: a submitted lot is never edited in place (updateDraft, discardDraft, DB check)', async () => {
    const lot = data<Lot>(await submit(await draft()));
    const upd = await client(app, asha).cmd(
      'lot.updateDraft',
      { lotId: lot.id, expectedRowVersion: lot.rowVersion, qtyKg: '999' },
      orgId,
    );
    expect(errorCode(upd)).toBe('E_LOT_NOT_USABLE');
    expect(
      errorCode(await client(app, asha).cmd('lot.discardDraft', { lotId: lot.id }, orgId)),
    ).toBe('E_LOT_NOT_USABLE');
    expect((await prisma.lot.findUniqueOrThrow({ where: { id: lot.id } })).qtyG).toBe(120_500n);
    // Database guard: a submitted lot can't lose its code.
    await expect(
      prisma.lot.update({ where: { id: lot.id }, data: { code: null } }),
    ).rejects.toThrow(/lot_code_after_draft|check constraint/i);
  });
});

describe('amend', () => {
  it('rejects quantity with "Quantity changes only through operations"', async () => {
    const lot = data<Lot>(await submit(await draft()));
    const res = await client(app, asha).cmd(
      'lot.amend',
      { lotId: lot.id, reason: 'typo', qtyKg: '100' },
      orgId,
    );
    expect(res.status).toBe(400);
    expect(JSON.stringify(res.body)).toContain('Quantity changes only through operations');
  });

  it('records one lot_amendment per changed field and audits each, visible in history', async () => {
    const lot = data<Lot>(await submit(await draft()));
    const out = data<
      Lot & { amendments: { field: string; oldValue: unknown; newValue: unknown }[] }
    >(
      await client(app, asha).cmd(
        'lot.amend',
        {
          lotId: lot.id,
          reason: 'Wrong date on the slip',
          harvestDate: '2026-11-18',
          notes: 'Rechecked slip',
        },
        orgId,
      ),
    );
    expect(out.harvestDate).toBe('2026-11-18');
    expect(out.amendments).toEqual([
      expect.objectContaining({
        field: 'harvestDate',
        oldValue: '2026-11-20',
        newValue: '2026-11-18',
      }),
      expect.objectContaining({ field: 'notes', oldValue: null, newValue: 'Rechecked slip' }),
    ]);
    expect(await prisma.lotAmendment.count({ where: { lotId: lot.id } })).toBe(2);

    const history = data<{
      items: { command: string; entityType: string; own: boolean; after?: unknown }[];
    }>(await client(app, asha).query('lot.history', { lotId: lot.id }, orgId));
    expect(history.items.map((i) => `${i.command}:${i.entityType}`)).toEqual([
      'lot.amend:LOT_AMENDMENT',
      'lot.amend:LOT_AMENDMENT',
      'lot.amend:LOT',
      'lot.submit:LOT',
      'lot.createDraft:LOT',
    ]);
    expect(history.items.every((i) => i.own && i.after !== undefined)).toBe(true);
  });

  it('only the declaring org can amend; drafts are edited, not amended', async () => {
    const lot = data<Lot>(await submit(await draft()));
    const other = await signUpAndIn(app);
    const otherOrg = (
      (await client(app, other).cmd('org.create', { name: 'Other', kinds: ['COLLECTOR'] }))
        .body as ApiOk<{ org: { id: string } }>
    ).data.org.id;
    expect(
      errorCode(
        await client(app, other).cmd(
          'lot.amend',
          { lotId: lot.id, reason: 'mine now', notes: 'x' },
          otherOrg,
        ),
      ),
    ).toBe('E_NOT_FOUND');
    const d = await draft();
    expect(
      errorCode(
        await client(app, asha).cmd(
          'lot.amend',
          { lotId: d.id, reason: 'early', notes: 'x' },
          orgId,
        ),
      ),
    ).toBe('E_LOT_NOT_USABLE');
  });
});

describe('list / get', () => {
  it('filters by status, code prefix, material and alert; DEPLETED is hidden by default', async () => {
    const a = data<Lot>(await submit(await draft()));
    const b = data<Lot>(await submit(await draft()));
    await prisma.lot.update({ where: { id: b.id }, data: { status: 'DEPLETED' } });
    await prisma.investigationFlag.create({
      data: {
        id: uuidv7(),
        lotId: a.id,
        raisedByOrgId: orgId,
        raisedByUserId: asha.userId,
        rootLotId: a.id,
        reason: 'test',
      },
    });

    const ids = async (params: Record<string, string>) =>
      data<{ items: Lot[] }>(
        await client(app, asha).query('lot.list', { limit: '100', ...params }, orgId),
      ).items.map((l) => l.id);

    expect(await ids({})).not.toContain(b.id);
    expect(await ids({ status: 'DEPLETED' })).toEqual([b.id]);
    expect(await ids({ q: a.code ?? '' })).toEqual([a.id]);
    expect(await ids({ alert: 'UNDER_INVESTIGATION' })).toEqual([a.id]);
    expect(await ids({ materialId })).toContain(a.id);
    const one = data<Lot>(await client(app, asha).query('lot.get', { code: a.code ?? '' }, orgId));
    expect(one.alert).toBe('UNDER_INVESTIGATION');
  });

  it('cursor pagination is stable: no duplicates or gaps, even when a lot is added between pages', async () => {
    const fresh = await signUpAndIn(app);
    const freshOrg = (
      (await client(app, fresh).cmd('org.create', { name: 'Pager', kinds: ['COLLECTOR'] }))
        .body as ApiOk<{ org: { id: string } }>
    ).data.org.id;
    const freshSite = data<{ id: string }>(
      await client(app, fresh).cmd(
        'site.create',
        { name: 'S', type: 'CULTIVATED', district: 'Pune', state: 'Maharashtra' },
        freshOrg,
      ),
    );
    const make = () =>
      client(app, fresh).cmd('lot.createDraft', { ...draftBody(), siteId: freshSite.id }, freshOrg);
    const created: string[] = [];
    for (let i = 0; i < 7; i++) created.push(data<Lot>(await make()).id);

    const page = async (cursor?: string) =>
      data<{ items: Lot[]; nextCursor: string | null }>(
        await client(app, fresh).query(
          'lot.list',
          { limit: '3', ...(cursor && { cursor }) },
          freshOrg,
        ),
      );
    const seen: string[] = [];
    let p = await page();
    seen.push(...p.items.map((l) => l.id));
    const late = data<Lot>(await make()).id; // inserted mid-way: newest, so it is before the cursor
    while (p.nextCursor) {
      p = await page(p.nextCursor);
      seen.push(...p.items.map((l) => l.id));
    }
    expect(new Set(seen).size).toBe(seen.length);
    expect([...seen].sort()).toEqual([...created].sort());
    expect(seen).not.toContain(late);
  });

  it('get returns counts per tab; other orgs and other orgs’ drafts are not found', async () => {
    const lot = data<Lot>(await submit(await draft()));
    const detail = data<Lot & { counts: Record<string, number> }>(
      await client(app, asha).query('lot.get', { code: lot.code ?? '' }, orgId),
    );
    expect(detail.counts).toEqual({
      lineage: 0,
      custody: 0,
      lab: 0,
      qa: 0,
      evidence: 0,
      history: 2,
    });

    const other = await signUpAndIn(app);
    const otherOrg = (
      (await client(app, other).cmd('org.create', { name: 'Other2', kinds: ['COLLECTOR'] }))
        .body as ApiOk<{ org: { id: string } }>
    ).data.org.id;
    expect(
      errorCode(await client(app, other).query('lot.get', { code: lot.code ?? '' }, otherOrg)),
    ).toBe('E_NOT_FOUND');
    const d = await draft();
    expect(errorCode(await client(app, other).query('lot.get', { lotId: d.id }, otherOrg))).toBe(
      'E_NOT_FOUND',
    );
    expect(
      errorCode(await client(app, other).query('lot.history', { lotId: lot.id }, otherOrg)),
    ).toBe('E_NOT_FOUND');
  });
});
