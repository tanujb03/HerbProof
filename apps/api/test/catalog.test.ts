// Catalog: materials, specs, versions, approve/retire, compare (SDD §12.4, §12.6, R11, R12).
import { v7 as uuidv7 } from 'uuid';
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { DEMO_LABEL } from '@herbproof/shared';

import { createApp } from '../src/app.js';
import { runCommand } from '../src/core/command/runner.js';
import { AppError } from '../src/core/errors/AppError.js';
import { prisma } from '../src/db/prisma.js';

import { client, errorCode, signUpAndIn, type ApiOk, type TestUser } from './helpers/http.js';

import type { Ctx } from '../src/core/command/types.js';
import type { Express } from 'express';

let app: Express;
let qa: TestUser;
let orgId: string;

type Version = {
  id: string;
  version: number;
  status: string;
  rowVersion: number;
  parameters: { code: string }[];
};

const PB = {
  code: 'PB',
  name: 'Lead',
  unit: 'ppm',
  method: 'ICP-MS',
  limitType: 'MAX',
  max: '10',
  requirement: 'REQUIRED',
};
const ASH = {
  code: 'TOTAL_ASH',
  name: 'Total ash',
  unit: '%',
  method: 'API',
  limitType: 'MAX',
  max: '7',
  requirement: 'REQUIRED',
};
const LOD = {
  code: 'LOD',
  name: 'Loss on drying',
  unit: '%',
  method: 'API',
  limitType: 'RANGE',
  min: '2',
  max: '12',
  requirement: 'OPTIONAL',
};
const WITH = {
  code: 'WITHANOLIDES',
  name: 'Withanolides',
  unit: '%',
  method: 'HPLC',
  limitType: 'REPORT_ONLY',
  requirement: 'OPTIONAL',
};

function ok<T>(res: { status: number; body: unknown }): Promise<T> {
  expect(res.status, JSON.stringify(res.body)).toBe(200);
  return Promise.resolve((res.body as ApiOk<T>).data);
}

async function newMaterial(name = `Withania somnifera${'x'.repeat(0)}`) {
  const unique = `${name.split(' ')[0] ?? 'Genus'} ${String.fromCharCode(97 + Math.floor(Math.random() * 26))}${uuidv7()
    .slice(-8)
    .replace(/[^a-z]/g, 'q')}`;
  return ok<{ id: string; botanicalName: string }>(
    await client(app, qa).cmd(
      'material.create',
      { botanicalName: unique, plantPart: 'ROOT' },
      orgId,
    ),
  );
}

async function specWithDraft() {
  const material = await newMaterial();
  const spec = await ok<{ id: string }>(
    await client(app, qa).cmd(
      'spec.create',
      { materialId: material.id, form: 'POWDER', name: 'Root powder' },
      orgId,
    ),
  );
  const draft = await ok<Version>(
    await client(app, qa).cmd('specVersion.createDraft', { specId: spec.id }, orgId),
  );
  return { spec, draft };
}

async function saveParams(draft: Version, parameters: unknown[]) {
  return client(app, qa).cmd(
    'specVersion.updateDraft',
    { specVersionId: draft.id, expectedRowVersion: draft.rowVersion, parameters },
    orgId,
  );
}

// A fresh app per test: the real 60 commands/min/user limiter would trip across this file.
beforeEach(() => {
  app = createApp();
});

beforeAll(async () => {
  app = createApp();
  qa = await signUpAndIn(app, 'Farah QA');
  const res = await client(app, qa).cmd('org.create', {
    name: 'Manufacturer X',
    kinds: ['MANUFACTURER'],
  });
  orgId = (res.body as ApiOk<{ org: { id: string } }>).data.org.id;
});

describe('material.create', () => {
  it('accepts "Genus species" names and rejects others', async () => {
    const api = client(app, qa);
    expect(
      (
        await api.cmd(
          'material.create',
          {
            botanicalName: 'Withania somnifera',
            plantPart: 'ROOT',
            commonNames: ['Ashwagandha'],
            regionalNames: { hi: ['अश्वगंधा'], mr: ['अश्वगंधा'] },
          },
          orgId,
        )
      ).status,
    ).toBe(200);
    expect(
      (
        await api.cmd(
          'material.create',
          { botanicalName: 'Tinospora cordifolia (willd.) miers', plantPart: 'STEM' },
          orgId,
        )
      ).status,
    ).toBe(400);
    expect(
      (await api.cmd('material.create', { botanicalName: 'tulsi', plantPart: 'LEAF' }, orgId))
        .status,
    ).toBe(400);
    expect(
      (
        await api.cmd(
          'material.create',
          {
            botanicalName: 'Ocimum tenuiflorum',
            plantPart: 'LEAF',
            commonNames: ['Tulsi', 'Holy basil'],
          },
          orgId,
        )
      ).status,
    ).toBe(200);
  });

  it('rejects a duplicate (botanical name, plant part) with E_ALREADY_EXISTS', async () => {
    const res = await client(app, qa).cmd(
      'material.create',
      { botanicalName: 'Withania somnifera', plantPart: 'ROOT' },
      orgId,
    );
    expect(errorCode(res)).toBe('E_ALREADY_EXISTS');
  });

  it('forbids roles outside ORG_ADMIN/QA_MANAGER', async () => {
    const proc = await signUpAndIn(app, 'Sunil');
    const org = (
      await client(app, proc).cmd('org.create', { name: 'Processor', kinds: ['PROCESSOR'] })
    ).body as ApiOk<{ org: { id: string } }>;
    await prisma.membership.updateMany({
      where: { orgId: org.data.org.id, userId: proc.userId },
      data: { roles: ['PROCESSOR'] },
    });
    const res = await client(app, proc).cmd(
      'material.create',
      { botanicalName: 'Bacopa monnieri', plantPart: 'WHOLE_PLANT' },
      org.data.org.id,
    );
    expect(res.status).toBe(403);
  });
});

describe('material.search', () => {
  it('finds by botanical name, common name and Hindi name', async () => {
    const api = client(app, qa);
    const names = async (q: string) =>
      (
        await ok<{ items: { botanicalName: string }[] }>(
          await api.query('material.search', { q }, orgId),
        )
      ).items.map((m) => m.botanicalName);
    expect(await names('withania')).toContain('Withania somnifera');
    expect(await names('ashwa')).toContain('Withania somnifera');
    expect(await names('अश्वगंधा')).toContain('Withania somnifera');
    expect(await names('holy basil')).toContain('Ocimum tenuiflorum');
    expect(await names('Withnia somnifera')).toContain('Withania somnifera'); // typo → trigram
  });
});

describe('spec versions', () => {
  it('validates limits: MAX needs max, MIN needs min, RANGE needs min < max, REPORT_ONLY none, codes unique', async () => {
    const { draft } = await specWithDraft();
    const bad = [
      [{ ...PB, max: null }],
      [{ ...PB, limitType: 'MIN', max: null }],
      [{ ...LOD, min: '12', max: '2' }],
      [{ ...LOD, min: '5', max: '5' }],
      [{ ...WITH, max: '1' }],
      [PB, { ...PB, name: 'Lead again' }],
      [{ ...PB, max: '1e3' }],
    ];
    for (const params of bad) {
      const res = await saveParams(draft, params);
      expect(res.status, JSON.stringify(params)).toBe(400);
    }
    expect((await saveParams(draft, [PB, ASH, LOD, WITH])).status).toBe(200);
  });

  it('uses optimistic concurrency: a stale rowVersion → E_CONFLICT_VERSION', async () => {
    const { draft } = await specWithDraft();
    expect((await saveParams(draft, [PB])).status).toBe(200);
    const stale = await saveParams(draft, [PB, ASH]); // same expectedRowVersion again
    expect(stale.status).toBe(409);
    expect(errorCode(stale)).toBe('E_CONFLICT_VERSION');
  });

  it('allows one draft at a time and copies the latest parameters into a new draft', async () => {
    const { spec, draft } = await specWithDraft();
    await saveParams(draft, [PB, ASH]);
    expect(
      errorCode(await client(app, qa).cmd('specVersion.createDraft', { specId: spec.id }, orgId)),
    ).toBe('E_ALREADY_EXISTS');

    await ok(await client(app, qa).cmd('specVersion.approve', { specVersionId: draft.id }, orgId));
    const v2 = await ok<Version>(
      await client(app, qa).cmd('specVersion.createDraft', { specId: spec.id }, orgId),
    );
    expect(v2.version).toBe(2);
    expect(v2.parameters.map((p) => p.code)).toEqual(['PB', 'TOTAL_ASH']);
  });

  it('approve needs a REQUIRED parameter, retires the previous APPROVED, and locks the version', async () => {
    const { spec, draft } = await specWithDraft();
    await saveParams(draft, [WITH]);
    expect(
      errorCode(
        await client(app, qa).cmd('specVersion.approve', { specVersionId: draft.id }, orgId),
      ),
    ).toBe('E_VALIDATION');

    const v1 = await ok<Version>(
      await saveParams({ ...draft, rowVersion: draft.rowVersion + 1 }, [PB]),
    );
    await ok(await client(app, qa).cmd('specVersion.approve', { specVersionId: v1.id }, orgId));
    const v2 = await ok<Version>(
      await client(app, qa).cmd('specVersion.createDraft', { specId: spec.id }, orgId),
    );
    const out = await ok<Version & { retired: Version | null }>(
      await client(app, qa).cmd('specVersion.approve', { specVersionId: v2.id }, orgId),
    );
    expect(out.status).toBe('APPROVED');
    expect(out.retired).toMatchObject({ id: v1.id, status: 'RETIRED' });

    // Approved versions are no longer editable (R3 spirit).
    expect(errorCode(await saveParams(out, [PB, ASH]))).toBe('E_CONFLICT_VERSION');

    const retired = await ok<Version>(
      await client(app, qa).cmd('specVersion.retire', { specVersionId: v2.id }, orgId),
    );
    expect(retired.status).toBe('RETIRED');
  });

  it('two approvals racing on one spec: one wins, the other gets E_CONFLICT_VERSION', async () => {
    const { spec, draft } = await specWithDraft();
    await saveParams(draft, [PB]);
    // A second draft of the same spec, inserted directly (the API allows one draft at a time).
    const other = await prisma.specVersion.create({
      data: {
        id: uuidv7(),
        specId: spec.id,
        version: 2,
        parameters: {
          create: [
            {
              id: uuidv7(),
              code: 'PB',
              name: 'Lead',
              unit: 'ppm',
              method: 'ICP-MS',
              limitType: 'MAX',
              max: '5',
              requirement: 'REQUIRED',
              displayOrder: 1,
            },
          ],
        },
      },
    });
    // Deterministic overlap: approve `draft` in an open transaction, send the API approval of
    // `other` while it is open (it blocks on the partial unique index), then commit.
    let apiCall: Promise<{ status: number; body: unknown }> | undefined;
    await prisma.$transaction(async (tx) => {
      await tx.specVersion.update({ where: { id: draft.id }, data: { status: 'APPROVED' } });
      apiCall = Promise.resolve(
        client(app, qa).cmd('specVersion.approve', { specVersionId: other.id }, orgId),
      );
      await new Promise((r) => setTimeout(r, 400));
    });
    if (!apiCall) throw new Error('API call was not started');
    const res = await apiCall;
    expect(res.status, JSON.stringify(res.body)).toBe(409);
    expect((res.body as { error: { code: string } }).error.code).toBe('E_CONFLICT_VERSION');
    expect(await prisma.specVersion.count({ where: { specId: spec.id, status: 'APPROVED' } })).toBe(
      1,
    );
  });

  it('two approvals of the same draft at once: exactly one succeeds', async () => {
    const { draft } = await specWithDraft();
    await saveParams(draft, [PB]);
    const results = await Promise.all([
      client(app, qa).cmd('specVersion.approve', { specVersionId: draft.id }, orgId),
      client(app, qa).cmd('specVersion.approve', { specVersionId: draft.id }, orgId),
    ]);
    expect(results.map((r) => r.status).sort()).toEqual([200, 409]);
    expect(
      await prisma.auditEvent.count({
        where: { command: 'specVersion.approve', entityId: draft.id },
      }),
    ).toBe(1);
  });

  it('the Copilot cannot approve (R11)', async () => {
    const { draft } = await specWithDraft();
    await saveParams(draft, [PB]);
    const ctx: Ctx = {
      requestId: uuidv7(),
      user: { id: qa.userId, name: 'Farah QA', locale: 'en' },
      orgId,
      roles: ['QA_MANAGER', 'ORG_ADMIN'],
      isSandbox: false,
      via: 'COPILOT',
      copilot: { taskId: uuidv7(), stepId: uuidv7() },
    };
    await expect(
      runCommand('specVersion.approve', { specVersionId: draft.id }, ctx),
    ).rejects.toSatisfy((e) => e instanceof AppError && e.code === 'E_RESERVED_HUMAN_ONLY');
    expect((await prisma.specVersion.findUniqueOrThrow({ where: { id: draft.id } })).status).toBe(
      'DRAFT',
    );
  });
});

describe('spec.compare and spec.get', () => {
  it('reports added, removed and changed parameters', async () => {
    const { spec, draft } = await specWithDraft();
    await saveParams(draft, [PB, ASH, LOD]);
    await ok(await client(app, qa).cmd('specVersion.approve', { specVersionId: draft.id }, orgId));
    const v2 = await ok<Version>(
      await client(app, qa).cmd('specVersion.createDraft', { specId: spec.id }, orgId),
    );
    await saveParams(v2, [
      { ...PB, max: '5' },
      { ...LOD, requirement: 'REQUIRED', min: '2.00' },
      WITH,
    ]);

    const diff = await ok<{
      added: { code: string }[];
      removed: { code: string }[];
      changed: { code: string; field: string; from: unknown; to: unknown }[];
    }>(await client(app, qa).query('spec.compare', { versionA: draft.id, versionB: v2.id }, orgId));
    expect(diff.added.map((p) => p.code)).toEqual(['WITHANOLIDES']);
    expect(diff.removed.map((p) => p.code)).toEqual(['TOTAL_ASH']);
    expect(diff.changed).toEqual([
      { code: 'PB', field: 'max', from: '10', to: '5' },
      { code: 'LOD', field: 'requirement', from: 'OPTIONAL', to: 'REQUIRED' },
    ]); // "2.00" vs "2" is not a change: limits are stored as exact decimals

    const full = await ok<{ versions: Version[] }>(
      await client(app, qa).query('spec.get', { specId: spec.id }, orgId),
    );
    expect(full.versions.map((v) => [v.version, v.status])).toEqual([
      [2, 'DRAFT'],
      [1, 'APPROVED'],
    ]);
  });

  it('labels demo versions', async () => {
    const { spec, draft } = await specWithDraft();
    await prisma.specVersion.update({ where: { id: draft.id }, data: { isDemo: true } });
    const full = await ok<{ versions: { demoLabel: string | null }[] }>(
      await client(app, qa).query('spec.get', { specId: spec.id }, orgId),
    );
    expect(full.versions[0]?.demoLabel).toBe(DEMO_LABEL);
  });

  it("hides another org's specs (R12)", async () => {
    const { spec, draft } = await specWithDraft();
    const other = await signUpAndIn(app, 'Other QA');
    const o = (
      await client(app, other).cmd('org.create', {
        name: 'Manufacturer Y',
        kinds: ['MANUFACTURER'],
      })
    ).body as ApiOk<{ org: { id: string } }>;
    const api = client(app, other);
    expect(errorCode(await api.query('spec.get', { specId: spec.id }, o.data.org.id))).toBe(
      'E_NOT_FOUND',
    );
    expect(
      errorCode(
        await api.query('spec.compare', { versionA: draft.id, versionB: draft.id }, o.data.org.id),
      ),
    ).toBe('E_NOT_FOUND');
    expect(
      errorCode(await api.cmd('specVersion.approve', { specVersionId: draft.id }, o.data.org.id)),
    ).toBe('E_NOT_FOUND');
    const list = await ok<{ items: unknown[] }>(await api.query('spec.list', {}, o.data.org.id));
    expect(list.items).toHaveLength(0);
  });
});

describe('material.usage (screen 22)', () => {
  it('counts the lots of each material the active org holds, nobody else’s', async () => {
    const { newOrg, material: mat, lot, ctxOf: ctx } = await import('./helpers/world.js');
    const { runQuery } = await import('../src/core/command/runner.js');
    const a = await newOrg('Holder');
    const b = await newOrg('Other');
    const m = await mat();
    await lot(a, m, 1_000n);
    await lot(a, m, 2_000n);
    await lot(b, m, 3_000n);
    const usage = async (o: typeof a) =>
      (
        (await runQuery('material.usage', {}, ctx(o))).data as {
          items: { materialId: string; lots: number }[];
        }
      ).items.find((i) => i.materialId === m)?.lots;
    expect(await usage(a)).toBe(2);
    expect(await usage(b)).toBe(1);
  });
});
