// Sites (SDD §9.2 site, §17: coordinates are never public).
import { z } from 'zod';

import { PublicPrecision, SiteType } from '../enums.js';
import { STATES_AND_UTS } from '../geo/states.js';

/** Coordinates as exact decimal strings with up to 6 decimals (numeric(9,6)). */
const coordinate = (limit: number) =>
  z
    .union([z.string().trim(), z.number()])
    .transform((v) => (typeof v === 'number' ? String(v) : v))
    .refine((v) => /^-?\d{1,3}(\.\d{1,6})?$/.test(v), { error: 'Up to 6 decimals.' })
    .refine((v) => Math.abs(Number(v)) <= limit, { error: `Must be within ±${String(limit)}.` });

const state = z.enum(STATES_AND_UTS);

const SiteFields = {
  name: z.string().trim().min(1).max(120),
  type: z.enum(SiteType),
  district: z.string().trim().min(1).max(80),
  state,
  lat: coordinate(90).nullable().optional(),
  lng: coordinate(180).nullable().optional(),
  publicPrecision: z.enum(PublicPrecision).default('DISTRICT'),
};

const bothOrNeither = (v: { lat?: string | null; lng?: string | null }) =>
  (v.lat == null) === (v.lng == null);

export const SiteCreateInput = z
  .object(SiteFields)
  .refine(bothOrNeither, { error: 'Give both latitude and longitude, or neither.', path: ['lng'] });

export const SiteUpdateInput = z
  .object({
    siteId: z.uuid(),
    name: SiteFields.name.optional(),
    type: SiteFields.type.optional(),
    district: SiteFields.district.optional(),
    state: state.optional(),
    lat: SiteFields.lat,
    lng: SiteFields.lng,
    publicPrecision: z.enum(PublicPrecision).optional(),
  })
  .refine((v) => (v.lat === undefined) === (v.lng === undefined) && bothOrNeither(v), {
    error: 'Change latitude and longitude together.',
    path: ['lng'],
  });

/** For the owning org only: includes coordinates. */
export const SiteDTO = z.object({
  id: z.uuid(),
  orgId: z.uuid(),
  name: z.string(),
  type: z.enum(SiteType),
  district: z.string(),
  state: z.string(),
  lat: z.string().nullable(),
  lng: z.string().nullable(),
  publicPrecision: z.enum(PublicPrecision),
});

/**
 * The only site shape any public or cross-org endpoint may return. `.strict()` makes a stray
 * lat/lng a hard error. District appears only when the owner allows DISTRICT precision.
 */
export const PublicSiteDTO = z
  .object({
    type: z.enum(SiteType),
    district: z.string().nullable(),
    state: z.string(),
  })
  .strict();

export const SiteListOutput = z.object({ items: z.array(SiteDTO) });

export type SiteDTO = z.infer<typeof SiteDTO>;
export type PublicSiteDTO = z.infer<typeof PublicSiteDTO>;

export function toPublicSite(site: {
  type: SiteDTO['type'];
  district: string;
  state: string;
  publicPrecision: SiteDTO['publicPrecision'];
}): PublicSiteDTO {
  return PublicSiteDTO.parse({
    type: site.type,
    district: site.publicPrecision === 'DISTRICT' ? site.district : null,
    state: site.state,
  });
}
