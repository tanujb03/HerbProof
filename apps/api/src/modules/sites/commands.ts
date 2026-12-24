// Sites (SDD §9.2 site, §12.4): where SOURCE lots come from. Coordinates stay inside the org.
import { z } from 'zod';

import { SiteCreateInput, SiteDTO, SiteListOutput, SiteUpdateInput } from '@herbproof/shared';

import { roles } from '../../core/authz/roles.js';
import { newId } from '../../core/clock.js';
import { defineCommand } from '../../core/command/defineCommand.js';
import { defineQuery } from '../../core/command/defineQuery.js';
import { AppError } from '../../core/errors/AppError.js';

const SITES = roles('sites'); // ORG_ADMIN, COLLECTOR, PROCESSOR

type SiteRow = {
  id: string;
  orgId: string;
  name: string;
  type: SiteDTO['type'];
  district: string;
  state: string;
  lat: { toString(): string } | null;
  lng: { toString(): string } | null;
  publicPrecision: SiteDTO['publicPrecision'];
};

export function toSiteDTO(s: SiteRow): SiteDTO {
  return {
    id: s.id,
    orgId: s.orgId,
    name: s.name,
    type: s.type,
    district: s.district,
    state: s.state,
    lat: s.lat === null ? null : s.lat.toString(),
    lng: s.lng === null ? null : s.lng.toString(),
    publicPrecision: s.publicPrecision,
  };
}

export const siteCreate = defineCommand({
  name: 'site.create',
  tier: 'WRITE',
  roles: SITES,
  input: SiteCreateInput,
  output: SiteDTO,
  describe: {
    en: 'Register a cultivation or wild-collection site',
    hi: 'खेती या जंगल-संग्रह स्थल दर्ज करें',
    mr: 'लागवडीचे किंवा जंगल-संकलनाचे ठिकाण नोंदवा',
  },
  criticalFields: ['name', 'type', 'district', 'state'],
  handler: async (ctx, input, tx) => {
    const s = await tx.site.create({
      data: {
        id: newId(),
        orgId: ctx.orgId,
        name: input.name,
        type: input.type,
        district: input.district,
        state: input.state,
        lat: input.lat ?? null,
        lng: input.lng ?? null,
        publicPrecision: input.publicPrecision,
      },
    });
    return toSiteDTO(s);
  },
  audit: (_input, out) => [{ entityType: 'SITE', entityId: out.id, after: out }],
  copilot: { expose: true },
});

export const siteUpdate = defineCommand({
  name: 'site.update',
  tier: 'WRITE',
  roles: SITES,
  input: SiteUpdateInput,
  output: SiteDTO.extend({ before: SiteDTO }),
  describe: {
    en: "Update a site's details",
    hi: 'स्थल का विवरण बदलें',
    mr: 'ठिकाणाचा तपशील बदला',
  },
  criticalFields: ['siteId'],
  handler: async (ctx, input, tx) => {
    const before = await tx.site.findUnique({ where: { id: input.siteId } });
    if (before?.orgId !== ctx.orgId)
      throw new AppError('E_NOT_FOUND', { message: 'Site not found.' });
    const after = await tx.site.update({
      where: { id: before.id },
      data: {
        ...(input.name !== undefined && { name: input.name }),
        ...(input.type !== undefined && { type: input.type }),
        ...(input.district !== undefined && { district: input.district }),
        ...(input.state !== undefined && { state: input.state }),
        ...(input.lat !== undefined && { lat: input.lat }),
        ...(input.lng !== undefined && { lng: input.lng }),
        ...(input.publicPrecision !== undefined && { publicPrecision: input.publicPrecision }),
      },
    });
    return { ...toSiteDTO(after), before: toSiteDTO(before) };
  },
  audit: (_input, out) => {
    const { before, ...after } = out;
    return [{ entityType: 'SITE', entityId: out.id, before, after }];
  },
  copilot: { expose: true },
});

export const siteList = defineQuery({
  name: 'site.list',
  roles: 'ANY_MEMBER',
  input: z.object({}),
  output: SiteListOutput,
  describe: {
    en: "List your organisation's sites",
    hi: 'अपने संगठन के स्थलों की सूची',
    mr: 'तुमच्या संस्थेच्या ठिकाणांची यादी',
  },
  handler: async (ctx, _input, db) => {
    const rows = await db.site.findMany({ where: { orgId: ctx.orgId }, orderBy: { name: 'asc' } });
    return { items: rows.map(toSiteDTO) };
  },
  copilot: { expose: true },
});
