// Sites (SDD §9.2, §17: site coordinates are never public).
import { beforeEach, describe, expect, it } from 'vitest';

import { PublicSiteDTO, STATES_AND_UTS, toPublicSite } from '@herbproof/shared';

import { createApp } from '../src/app.js';
import { prisma } from '../src/db/prisma.js';

import { client, errorCode, signUpAndIn, type ApiOk, type TestUser } from './helpers/http.js';

import type { Express } from 'express';

type Site = { id: string; lat: string | null; lng: string | null; district: string; state: string };

let app: Express;

beforeEach(() => {
  app = createApp();
});

async function collectorOrg(): Promise<{ user: TestUser; orgId: string }> {
  const user = await signUpAndIn(app, 'Asha Collector');
  const res = await client(app, user).cmd('org.create', {
    name: 'Collector A',
    kinds: ['COLLECTOR'],
  });
  return { user, orgId: (res.body as ApiOk<{ org: { id: string } }>).data.org.id };
}

const NASHIK = {
  name: 'Nashik wild patch',
  type: 'WILD',
  district: 'Nashik',
  state: 'Maharashtra',
  lat: '19.997453',
  lng: 73.789802,
  publicPrecision: 'DISTRICT',
};

describe('site.create / site.list / site.update', () => {
  it('creates and lists sites; the owner sees coordinates as exact decimals', async () => {
    const { user, orgId } = await collectorOrg();
    const created = await client(app, user).cmd('site.create', NASHIK, orgId);
    expect(created.status, JSON.stringify(created.body)).toBe(200);
    const site = (created.body as ApiOk<Site>).data;
    expect(site).toMatchObject({ lat: '19.997453', lng: '73.789802', district: 'Nashik' });

    const list = (await client(app, user).query('site.list', {}, orgId)).body as ApiOk<{
      items: Site[];
    }>;
    expect(list.data.items.map((s) => s.id)).toEqual([site.id]);
  });

  it('accepts all 28 states and 8 UTs and nothing else', async () => {
    expect(STATES_AND_UTS).toHaveLength(36);
    const { user, orgId } = await collectorOrg();
    expect(
      (await client(app, user).cmd('site.create', { ...NASHIK, state: 'Ladakh' }, orgId)).status,
    ).toBe(200);
    expect(
      (await client(app, user).cmd('site.create', { ...NASHIK, state: 'Bombay' }, orgId)).status,
    ).toBe(400);
  });

  it('needs latitude and longitude together, within range, with ≤ 6 decimals', async () => {
    const { user, orgId } = await collectorOrg();
    const api = client(app, user);
    expect((await api.cmd('site.create', { ...NASHIK, lng: undefined }, orgId)).status).toBe(400);
    expect((await api.cmd('site.create', { ...NASHIK, lat: '91' }, orgId)).status).toBe(400);
    expect((await api.cmd('site.create', { ...NASHIK, lat: '19.1234567' }, orgId)).status).toBe(
      400,
    );
    expect(
      (await api.cmd('site.create', { ...NASHIK, lat: undefined, lng: undefined }, orgId)).status,
    ).toBe(200);
  });

  it('updates own sites only; other orgs get not-found and lab roles are forbidden', async () => {
    const { user, orgId } = await collectorOrg();
    const site = ((await client(app, user).cmd('site.create', NASHIK, orgId)).body as ApiOk<Site>)
      .data;

    const upd = await client(app, user).cmd(
      'site.update',
      { siteId: site.id, publicPrecision: 'STATE' },
      orgId,
    );
    expect((upd.body as ApiOk<{ publicPrecision: string }>).data.publicPrecision).toBe('STATE');

    const other = await collectorOrg();
    expect(
      errorCode(
        await client(app, other.user).cmd(
          'site.update',
          { siteId: site.id, name: 'x' },
          other.orgId,
        ),
      ),
    ).toBe('E_NOT_FOUND');

    const lab = await signUpAndIn(app, 'Meera Lab');
    const labOrg = (await client(app, lab).cmd('org.create', { name: 'Lab', kinds: ['LAB'] }))
      .body as ApiOk<{ org: { id: string } }>;
    await prisma.membership.updateMany({
      where: { userId: lab.userId },
      data: { roles: ['LAB_TECH'] },
    });
    expect((await client(app, lab).cmd('site.create', NASHIK, labOrg.data.org.id)).status).toBe(
      403,
    );
  });
});

describe('public site view never carries coordinates (SDD §17)', () => {
  it('drops lat/lng and honours public precision', () => {
    const row = {
      type: 'WILD' as const,
      district: 'Nashik',
      state: 'Maharashtra',
      lat: '19.997453',
      lng: '73.789802',
    };
    const district = toPublicSite({ ...row, publicPrecision: 'DISTRICT' });
    const state = toPublicSite({ ...row, publicPrecision: 'STATE' });

    expect(district).toEqual({ type: 'WILD', district: 'Nashik', state: 'Maharashtra' });
    expect(state).toEqual({ type: 'WILD', district: null, state: 'Maharashtra' });
    for (const out of [district, state]) {
      const json = JSON.stringify(out);
      expect(json).not.toMatch(/lat|lng|19\.99|73\.78/);
    }
  });

  it('the public schema rejects any object that carries coordinates', () => {
    expect(() =>
      PublicSiteDTO.parse({ type: 'WILD', district: null, state: 'Goa', lat: '15.2', lng: '74.1' }),
    ).toThrow();
  });
});
