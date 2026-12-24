// Onboarding support (P58): catalog.seedDefaults (starter catalog) and org.update GSTIN.
import { beforeEach, describe, expect, it } from 'vitest';
import { ZodError } from 'zod';

import { DEMO_SPEC_TEMPLATE_NAME } from '@herbproof/shared';

import '../src/modules/index.js';
import { runCommand, runQuery } from '../src/core/command/runner.js';
import { AppError } from '../src/core/errors/AppError.js';
import { prisma } from '../src/db/prisma.js';

import { colleague, ctxOf, newOrg, type Actor } from './helpers/world.js';

let admin: Actor;

const code = async (p: Promise<unknown>) => {
  try {
    await p;
    return 'OK';
  } catch (e) {
    if (e instanceof AppError) return e.code;
    // runCommand throws the input ZodError as is; the HTTP layer maps it to E_VALIDATION.
    return e instanceof ZodError ? 'E_VALIDATION' : String(e);
  }
};

beforeEach(async () => {
  admin = await newOrg('Onboarding Co', ['PROCESSOR']);
});

describe('catalog.seedDefaults', () => {
  it('ensures the chosen defaults exist and creates the demo spec template as a DRAFT', async () => {
    const out = (
      await runCommand(
        'catalog.seedDefaults',
        { materials: ['ashwagandha', 'amla'], specTemplate: true },
        ctxOf(admin, ['ORG_ADMIN']),
      )
    ).data as {
      materials: { botanicalName: string }[];
      specId: string;
      specVersionId: string;
    };
    expect(out.materials.map((m) => m.botanicalName)).toEqual([
      'Withania somnifera',
      'Phyllanthus emblica',
    ]);
    const spec = await prisma.spec.findUniqueOrThrow({
      where: { id: out.specId },
      include: { versions: { include: { parameters: true } } },
    });
    expect(spec.orgId).toBe(admin.orgId);
    expect(spec.name).toBe(DEMO_SPEC_TEMPLATE_NAME);
    expect(spec.versions).toHaveLength(1);
    expect(spec.versions[0]?.status).toBe('DRAFT'); // approval stays a QA step
    expect(spec.versions[0]?.isDemo).toBe(true);
    expect(spec.versions[0]?.parameters.length).toBeGreaterThan(10);
  });

  it('is idempotent: a second call reuses materials and the template', async () => {
    const ctx = ctxOf(admin, ['ORG_ADMIN']);
    const a = (
      await runCommand('catalog.seedDefaults', { materials: ['brahmi'], specTemplate: true }, ctx)
    ).data as { specId: string; materials: { id: string }[] };
    const b = (
      await runCommand(
        'catalog.seedDefaults',
        { materials: ['brahmi'], specTemplate: true },
        { ...ctx, requestId: crypto.randomUUID() },
      )
    ).data as { specId: string; materials: { id: string }[] };
    expect(b.specId).toBe(a.specId);
    expect(b.materials[0]?.id).toBe(a.materials[0]?.id);
    expect(
      await prisma.spec.count({ where: { orgId: admin.orgId, name: DEMO_SPEC_TEMPLATE_NAME } }),
    ).toBe(1);
  });

  it('refuses an empty request and unknown keys', async () => {
    const ctx = ctxOf(admin, ['ORG_ADMIN']);
    expect(
      await code(runCommand('catalog.seedDefaults', { materials: [], specTemplate: false }, ctx)),
    ).toBe('E_VALIDATION');
    expect(
      await code(
        runCommand('catalog.seedDefaults', { materials: ['neem'], specTemplate: false }, ctx),
      ),
    ).toBe('E_VALIDATION');
  });

  it('is forbidden to roles outside catalog (e.g. a collector)', async () => {
    const c = await colleague(admin, ['COLLECTOR']);
    expect(
      await code(
        runCommand(
          'catalog.seedDefaults',
          { materials: ['amla'], specTemplate: false },
          ctxOf(c, ['COLLECTOR']),
        ),
      ),
    ).toBe('E_FORBIDDEN');
  });
});

describe('org.update GSTIN', () => {
  it('stores an upper-cased valid GSTIN, clears it with "", and refuses a bad one', async () => {
    const ctx = ctxOf(admin, ['ORG_ADMIN']);
    const out = (
      await runCommand('org.update', { gstin: '27aapfu0939f1zv', state: 'Maharashtra' }, ctx)
    ).data as { gstin: string | null };
    expect(out.gstin).toBe('27AAPFU0939F1ZV');
    const me = (await runQuery('me', {}, ctx)).data as {
      memberships: { orgId: string; gstin: string | null; state: string | null }[];
    };
    expect(me.memberships.find((m) => m.orgId === admin.orgId)).toMatchObject({
      gstin: '27AAPFU0939F1ZV',
      state: 'Maharashtra',
    });
    expect(
      await code(
        runCommand(
          'org.update',
          { gstin: 'NOT-A-GSTIN' },
          { ...ctx, requestId: crypto.randomUUID() },
        ),
      ),
    ).toBe('E_VALIDATION');
    const cleared = (
      await runCommand('org.update', { gstin: '' }, { ...ctx, requestId: crypto.randomUUID() })
    ).data as { gstin: string | null };
    expect(cleared.gstin).toBeNull();
  });
});

describe('lot.summary counts match lot.list (09a fix pass 2)', () => {
  it('FLAGGED includes depleted flagged lots, and the matching list returns exactly that many', async () => {
    const { lot, material, newOrg: org2 } = await import('./helpers/world.js');
    const holder = await newOrg('Summary Holder', ['PROCESSOR']);
    const raiser = await org2('Summary Raiser', ['MANUFACTURER']);
    const m = await material();
    const active = await lot(holder, m);
    const depleted = await lot(holder, m, 0n, { status: 'DEPLETED' });
    await lot(holder, m); // not flagged
    for (const l of [active, depleted]) {
      await prisma.investigationFlag.create({
        data: {
          id: crypto.randomUUID(),
          lotId: l.id,
          rootLotId: l.id,
          raisedByOrgId: raiser.orgId,
          raisedByUserId: raiser.userId,
          reason: 'Lead above limit in a sister lot',
        },
      });
    }
    const ctx = ctxOf(holder);
    const summary = (await runQuery('lot.summary', {}, ctx)).data as {
      flagged: number;
      active: number;
    };
    expect(summary.flagged).toBe(2);
    // What the summary strip applies on click: every status + the investigation alert.
    const flaggedList = (
      await runQuery(
        'lot.list',
        {
          status: ['DRAFT', 'ACTIVE', 'IN_TRANSIT', 'DEPLETED', 'QUARANTINED', 'REJECTED'],
          alert: 'UNDER_INVESTIGATION',
        },
        ctx,
      )
    ).data as { items: unknown[] };
    expect(flaggedList.items).toHaveLength(summary.flagged);
    const activeList = (await runQuery('lot.list', { status: ['ACTIVE'] }, ctx)).data as {
      items: unknown[];
    };
    expect(activeList.items).toHaveLength(summary.active);
  });
});
