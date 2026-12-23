// Org module schemas (SDD §4, §12.4), shared by the API and web forms.
import { z } from 'zod';

import { MembershipStatus, OrgKind, PartnerLinkStatus, Role } from '../enums.js';

const kind = z.enum(OrgKind);
const role = z.enum(Role);
const roleList = z
  .array(role)
  .min(1)
  .max(6)
  .transform((r) => [...new Set(r)]);
const text = (max: number) => z.string().trim().min(1).max(max);
const optionalText = (max: number) => z.string().trim().max(max).optional();

/** GSTIN: 2 digits + 13 upper-case alphanumerics (onboarding step 1). '' clears it. */
export const GSTIN_RE = /^[0-9]{2}[A-Z0-9]{13}$/;
const gstin = z
  .string()
  .trim()
  .transform((v) => v.toUpperCase())
  .refine((v) => v === '' || GSTIN_RE.test(v), { error: 'gstin' });

// ── Inputs ──
export const OrgCreateInput = z.object({
  name: text(120),
  kinds: z
    .array(kind)
    .min(1)
    .max(4)
    .transform((k) => [...new Set(k)]),
  district: optionalText(80),
  state: optionalText(80),
});
export const OrgUpdateInput = z
  .object({
    name: text(120).optional(),
    kinds: z
      .array(kind)
      .min(1)
      .max(4)
      .transform((k) => [...new Set(k)])
      .optional(),
    district: optionalText(80),
    state: optionalText(80),
    gstin: gstin.optional(),
  })
  // zod drops absent optional keys, so an empty object means nothing was sent.
  .refine((v) => Object.keys(v).length > 0, { error: 'Nothing to update.' });

export const MemberInviteInput = z.object({
  roles: roleList,
  email: z.email().max(254).optional(),
});
export const MemberUpdateRolesInput = z.object({ userId: z.uuid(), roles: roleList });
export const MemberSuspendInput = z.object({ userId: z.uuid() });
export const InviteAcceptInput = z.object({ token: z.string().min(20).max(100) });

export const PartnerRequestInput = z.object({ orgSlug: z.string().trim().min(1).max(80) });
export const PartnerRespondInput = z.object({ linkId: z.uuid(), accept: z.boolean() });
export const PartnerRevokeInput = z.object({ linkId: z.uuid() });

// ── Outputs (DTOs) ──
export const OrgDTO = z.object({
  id: z.uuid(),
  slug: z.string(),
  name: z.string(),
  kinds: z.array(kind),
  district: z.string().nullable(),
  state: z.string().nullable(),
  gstin: z.string().nullable(),
  isSandbox: z.boolean(),
  createdAt: z.string(),
});
export const MembershipDTO = z.object({
  id: z.uuid(),
  orgId: z.uuid(),
  userId: z.uuid(),
  roles: z.array(role),
  status: z.enum(MembershipStatus),
});
export const OrgCreateOutput = z.object({ org: OrgDTO, membership: MembershipDTO });
export const InviteDTO = z.object({
  inviteId: z.uuid(),
  /** Relative URL holding the only copy of the raw token. */
  url: z.string(),
  roles: z.array(role),
  email: z.string().nullable(),
  expiresAt: z.string(),
});
export const InviteAcceptOutput = z.object({ orgId: z.uuid(), membership: MembershipDTO });
export const PartnerLinkDTO = z.object({
  id: z.uuid(),
  orgAId: z.uuid(),
  orgBId: z.uuid(),
  status: z.enum(PartnerLinkStatus),
  requestedByOrg: z.uuid(),
  createdAt: z.string(),
  decidedAt: z.string().nullable(),
});

export const MeOutput = z.object({
  user: z.object({
    id: z.uuid(),
    name: z.string(),
    email: z.string(),
    locale: z.string(),
    theme: z.enum(['light', 'dark', 'system']),
    voiceEnabled: z.boolean(),
    tourStep: z.number().int().nullable(),
  }),
  memberships: z.array(
    z.object({
      orgId: z.uuid(),
      orgName: z.string(),
      orgSlug: z.string(),
      kinds: z.array(kind),
      isSandbox: z.boolean(),
      /** Org details for onboarding step 1 (prefill + "done" check). */
      district: z.string().nullable(),
      state: z.string().nullable(),
      gstin: z.string().nullable(),
      roles: z.array(role),
      status: z.enum(MembershipStatus),
    }),
  ),
});
export const OrgMembersOutput = z.object({
  items: z.array(
    z.object({
      membershipId: z.uuid(),
      userId: z.uuid(),
      name: z.string(),
      email: z.string(),
      roles: z.array(role),
      status: z.enum(MembershipStatus),
      joinedAt: z.string(),
    }),
  ),
});
export const PartnerListOutput = z.object({
  items: z.array(
    z.object({
      id: z.uuid(),
      status: z.enum(PartnerLinkStatus),
      direction: z.enum(['OUTGOING', 'INCOMING']),
      partner: z.object({ id: z.uuid(), slug: z.string(), name: z.string(), kinds: z.array(kind) }),
      createdAt: z.string(),
      decidedAt: z.string().nullable(),
    }),
  ),
});
export const PublicInviteOutput = z.object({
  orgName: z.string(),
  kinds: z.array(kind),
  roles: z.array(role),
  inviterName: z.string(),
  email: z.string().nullable(),
  expiresAt: z.string(),
  status: z.enum(['PENDING', 'ACCEPTED', 'EXPIRED']),
});

export type OrgDTO = z.infer<typeof OrgDTO>;
export type MembershipDTO = z.infer<typeof MembershipDTO>;
export type PartnerLinkDTO = z.infer<typeof PartnerLinkDTO>;

// ── Profile (P50: theme persisted to the profile; P5x settings) ──
export const ProfileUpdateInput = z
  .object({
    theme: z.enum(['light', 'dark', 'system']).optional(),
    locale: z.enum(['en', 'hi', 'mr']).optional(),
    voiceEnabled: z.boolean().optional(),
    /** Follow-the-lot tour progress (null = not started / finished). */
    tourStep: z.number().int().min(0).max(9).nullable().optional(),
  })
  .refine((v) => Object.keys(v).length > 0, { error: 'Change at least one setting.' });
export const ProfileDTO = z.object({
  userId: z.uuid(),
  theme: z.enum(['light', 'dark', 'system']),
  locale: z.enum(['en', 'hi', 'mr']),
  voiceEnabled: z.boolean(),
  tourStep: z.number().int().nullable(),
});
