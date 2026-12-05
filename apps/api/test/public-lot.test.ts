// Strict public lot view: collector names, notes and site coordinates never leave the declaring org.
import { v7 as uuidv7 } from 'uuid';
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { PublicLotDTO, toPublicLot } from '@herbproof/shared';

import { createApp } from '../src/app.js';
import { prisma } from '../src/db/prisma.js';

import { client, signUpAndIn, type ApiOk, type TestUser } from './helpers/http.js';

import type { Express } from 'express';

const SECRET_NAMES = ['Asha Pawar', 'Lata Bhoir'];
const SECRET_NOTE = 'Paid in cash at the Nashik patch';

const row = {
  id: uuidv7(),
  code: 'LOT-2026-000042',
  status: 'ACTIVE' as const,
  alert: 'NONE' as const,
  originType: 'SOURCE' as const,
  material: {
    id: uuidv7(),
    botanicalName: 'Withania somnifera',
    plantPart: 'ROOT' as const,
    commonNames: ['Ashwagandha'],
  },
  form: 'FRESH' as const,
  qtyG: 120_500n,
  initialQtyG: 120_500n,
  holderOrg: { id: uuidv7(), name: 'Collector A' },
  originOrg: { id: uuidv7(), name: 'Collector A' },
  site: {
    type: 'WILD' as const,
    district: 'Nashik',
    state: 'Maharashtra',
    publicPrecision: 'STATE' as const,
    name: "Asha's patch",
    lat: '19.997453',
    lng: '73.789802',
  },
  harvestDate: new Date('2026-11-20T00:00:00Z'),
  submittedAt: new Date('2026-11-21T10:00:00Z'),
  updatedAt: new Date('2026-11-21T10:00:00Z'),
  // Personal data present on the source row: must never come out.
  collectorNames: SECRET_NAMES,
  notes: SECRET_NOTE,
  declaredBy: uuidv7(),
};

describe('toPublicLot / PublicLotDTO', () => {
  it('builds the public view without collector names, notes, site name or coordinates', () => {
    const view = toPublicLot(row);
    expect(view.view).toBe('SHARED');
    expect(view.site).toEqual({ type: 'WILD', district: null, state: 'Maharashtra' }); // STATE precision
    expect(view).toMatchObject({ code: 'LOT-2026-000042', qtyKg: '120.500' });
    const json = JSON.stringify(view);
    for (const secret of [
      ...SECRET_NAMES,
      SECRET_NOTE,
      'patch',
      '19.99',
      '73.78',
      'collectorNames',
      'notes',
      'declaredBy',
    ]) {
      expect(json).not.toContain(secret);
    }
  });

  it('a stray personal field fails validation (top level and nested)', () => {
    const ok = toPublicLot(row);
    expect(() => PublicLotDTO.parse({ ...ok, collectorNames: SECRET_NAMES })).toThrow();
    expect(() => PublicLotDTO.parse({ ...ok, notes: SECRET_NOTE })).toThrow();
    expect(() => PublicLotDTO.parse({ ...ok, site: { ...ok.site, lat: '19.9' } })).toThrow();
    expect(() => PublicLotDTO.parse({ ...ok, material: { ...ok.material, notes: 'x' } })).toThrow();
    expect(() =>
      PublicLotDTO.parse({ ...ok, holderOrg: { ...ok.holderOrg, email: 'a@b.c' } }),
    ).toThrow();
  });
});

describe('cross-org output', () => {
  let app: Express;
  let collector: { user: TestUser; orgId: string };
  let processor: { user: TestUser; orgId: string };
  let lotCode: string;

  beforeEach(() => {
    app = createApp();
  });

  beforeAll(async () => {
    app = createApp();
    const mk = async (name: string, kind: string) => {
      const user = await signUpAndIn(app, name);
      const res = await client(app, user).cmd('org.create', { name, kinds: [kind] });
      return { user, orgId: (res.body as ApiOk<{ org: { id: string } }>).data.org.id };
    };
    collector = await mk('Collector A', 'COLLECTOR');
    processor = await mk('Processor P', 'PROCESSOR');

    const api = client(app, collector.user);
    const material = await prisma.material.create({
      data: {
        id: uuidv7(),
        botanicalName: `Withania publica${uuidv7().slice(-6)}`,
        plantPart: 'ROOT',
      },
    });
    const site = (
      await api.cmd(
        'site.create',
        {
          name: "Asha's patch",
          type: 'WILD',
          district: 'Nashik',
          state: 'Maharashtra',
          lat: '19.997453',
          lng: '73.789802',
          publicPrecision: 'DISTRICT',
        },
        collector.orgId,
      )
    ).body as ApiOk<{ id: string }>;
    const draft = (
      await api.cmd(
        'lot.createDraft',
        {
          materialId: material.id,
          form: 'FRESH',
          qtyKg: '120.5',
          siteId: site.data.id,
          harvestDate: '2026-11-20',
          collectorNames: SECRET_NAMES,
          notes: SECRET_NOTE,
        },
        collector.orgId,
      )
    ).body as ApiOk<{ id: string; rowVersion: number }>;
    const submitted = (
      await api.cmd(
        'lot.submit',
        {
          lotId: draft.data.id,
          expectedRowVersion: draft.data.rowVersion,
          qtyKg: '120.5',
          materialId: material.id,
          siteId: site.data.id,
          harvestDate: '2026-11-20',
        },
        collector.orgId,
      )
    ).body as ApiOk<{ id: string; code: string }>;
    lotCode = submitted.data.code;

    // Simulate a completed transfer to an ACTIVE partner (transfers arrive in P31).
    const [a, b] =
      collector.orgId < processor.orgId
        ? [collector.orgId, processor.orgId]
        : [processor.orgId, collector.orgId];
    await prisma.partnerLink.create({
      data: {
        id: uuidv7(),
        orgAId: a,
        orgBId: b,
        status: 'ACTIVE',
        requestedByOrg: collector.orgId,
      },
    });
    await prisma.transfer.create({
      data: {
        id: uuidv7(),
        code: `TR-PUB-${uuidv7().slice(-6)}`,
        lotId: submitted.data.id,
        fromOrgId: collector.orgId,
        toOrgId: processor.orgId,
        dispatchedG: 120_500n,
        receivedG: 120_500n,
        status: 'RECEIVED',
        dispatchedBy: collector.user.userId,
      },
    });
    await prisma.lot.update({
      where: { id: submitted.data.id },
      data: { holderOrgId: processor.orgId },
    });
  });

  it('the declaring org still sees its own view', async () => {
    const res = await client(app, collector.user).query(
      'lot.get',
      { code: lotCode },
      collector.orgId,
    );
    const lot = (res.body as ApiOk<{ view: string; collectorNames: string[]; notes: string }>).data;
    expect(lot).toMatchObject({ view: 'OWN', collectorNames: SECRET_NAMES, notes: SECRET_NOTE });
  });

  it('another org (holder after a transfer) gets only the SHARED view from lot.get and lot.list', async () => {
    const get = await client(app, processor.user).query(
      'lot.get',
      { code: lotCode },
      processor.orgId,
    );
    expect(get.status, JSON.stringify(get.body)).toBe(200);
    const shared = (get.body as ApiOk<Record<string, unknown>>).data;
    expect(shared.view).toBe('SHARED');
    expect(shared.site).toEqual({ type: 'WILD', district: 'Nashik', state: 'Maharashtra' });
    expect(Object.keys(shared)).not.toEqual(expect.arrayContaining(['collectorNames']));

    const list = await client(app, processor.user).query('lot.list', {}, processor.orgId);
    const items = (list.body as ApiOk<{ items: { view: string; code: string }[] }>).data.items;
    expect(items.find((l) => l.code === lotCode)?.view).toBe('SHARED');

    for (const body of [get.body, list.body]) {
      const json = JSON.stringify(body);
      for (const secret of [
        ...SECRET_NAMES,
        SECRET_NOTE,
        "Asha's patch",
        '19.997453',
        '73.789802',
      ]) {
        expect(json).not.toContain(secret);
      }
    }
  });
});
