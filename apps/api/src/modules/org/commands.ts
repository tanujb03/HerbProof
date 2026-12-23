// Org, membership, invite and partner commands (SDD §4, §12.4).
import { v7 as uuidv7 } from 'uuid';
import { z } from 'zod';

import {
  InviteAcceptInput,
  InviteAcceptOutput,
  InviteDTO,
  MemberInviteInput,
  MembershipDTO,
  MemberSuspendInput,
  MemberUpdateRolesInput,
  OrgCreateInput,
  OrgCreateOutput,
  OrgDTO,
  OrgUpdateInput,
  PartnerLinkDTO,
  PartnerRequestInput,
  PartnerRespondInput,
  PartnerRevokeInput,
} from '@herbproof/shared';

import { userIsSandbox } from '../../core/authz/orgContext.js';
import { orderedPair } from '../../core/authz/policies.js';
import { roles } from '../../core/authz/roles.js';
import { defineCommand } from '../../core/command/defineCommand.js';
import { AppError } from '../../core/errors/AppError.js';
import { inOrder } from '../../db/inOrder.js';

import {
  assertAdminRemains,
  hashInviteToken,
  INVITE_TTL_MS,
  newInviteToken,
  rolesForCreator,
  toMembershipDTO,
  toOrgDTO,
  toPartnerLinkDTO,
  uniqueSlug,
} from './service.js';

const ADMIN = roles('admin');

// ───────────── Organisations ─────────────

export const orgCreate = defineCommand({
  name: 'org.create',
  tier: 'WRITE',
  scope: 'USER',
  roles: 'ANY_MEMBER',
  input: OrgCreateInput,
  output: OrgCreateOutput,
  describe: {
    en: 'Create a new organisation; you become its admin',
    hi: 'नया संगठन बनाएँ; आप इसके एडमिन बनेंगे',
    mr: 'नवीन संस्था तयार करा; तुम्ही तिचे अ‍ॅडमिन व्हाल',
  },
  criticalFields: ['name', 'kinds'],
  policy: async (ctx, _input, tx) => {
    // Sandbox users cannot create real orgs (SDD §14).
    if ((await userIsSandbox(tx, ctx.user.id)) === true) {
      throw new AppError('E_FORBIDDEN', { message: 'Sandbox users cannot create organisations.' });
    }
  },
  handler: async (ctx, input, tx) => {
    const org = await tx.organization.create({
      data: {
        id: uuidv7(),
        slug: await uniqueSlug(tx, input.name),
        name: input.name,
        kinds: input.kinds,
        district: input.district ?? null,
        state: input.state ?? null,
        createdBy: ctx.user.id,
      },
    });
    const membership = await tx.membership.create({
      data: {
        id: uuidv7(),
        orgId: org.id,
        userId: ctx.user.id,
        roles: rolesForCreator(input.kinds),
      },
    });
    return { org: toOrgDTO(org), membership: toMembershipDTO(membership) };
  },
  audit: (_input, out) => [
    { entityType: 'ORGANIZATION', entityId: out.org.id, orgId: out.org.id, after: out.org },
    {
      entityType: 'MEMBERSHIP',
      entityId: out.membership.id,
      orgId: out.org.id,
      after: out.membership,
    },
  ],
  copilot: { expose: true },
});

export const orgUpdate = defineCommand({
  name: 'org.update',
  tier: 'WRITE',
  roles: ADMIN,
  input: OrgUpdateInput,
  output: OrgDTO.extend({ before: OrgDTO }),
  describe: {
    en: "Update your organisation's name, kinds, location or GSTIN",
    hi: 'अपने संगठन का नाम, प्रकार या स्थान बदलें',
    mr: 'तुमच्या संस्थेचे नाव, प्रकार किंवा ठिकाण बदला',
  },
  handler: async (ctx, input, tx) => {
    const before = await tx.organization.findUniqueOrThrow({ where: { id: ctx.orgId } });
    const after = await tx.organization.update({
      where: { id: ctx.orgId },
      data: {
        ...(input.name !== undefined && { name: input.name }),
        ...(input.kinds !== undefined && { kinds: input.kinds }),
        ...(input.district !== undefined && { district: input.district || null }),
        ...(input.state !== undefined && { state: input.state || null }),
        ...(input.gstin !== undefined && { gstin: input.gstin || null }),
      },
    });
    return { ...toOrgDTO(after), before: toOrgDTO(before) };
  },
  audit: (_input, out) => {
    const { before, ...after } = out;
    return [{ entityType: 'ORGANIZATION', entityId: out.id, before, after }];
  },
  copilot: { expose: true },
});

// ───────────── Members and invites ─────────────

export const memberInvite = defineCommand({
  name: 'member.invite',
  tier: 'WRITE',
  roles: ADMIN,
  input: MemberInviteInput,
  output: InviteDTO,
  describe: {
    en: 'Invite someone to your organisation with the given roles',
    hi: 'किसी को दी गई भूमिकाओं के साथ अपने संगठन में आमंत्रित करें',
    mr: 'एखाद्याला दिलेल्या भूमिकांसह तुमच्या संस्थेत आमंत्रित करा',
  },
  criticalFields: ['roles', 'email'],
  handler: async (ctx, input, tx) => {
    const { token, hash } = newInviteToken();
    const invite = await tx.invite.create({
      data: {
        id: uuidv7(),
        orgId: ctx.orgId,
        tokenHash: hash,
        roles: input.roles,
        email: input.email?.toLowerCase() ?? null,
        expiresAt: new Date(Date.now() + INVITE_TTL_MS),
        createdBy: ctx.user.id,
      },
    });
    return {
      inviteId: invite.id,
      url: `/invite/${token}`,
      roles: invite.roles,
      email: invite.email,
      expiresAt: invite.expiresAt.toISOString(),
    };
  },
  // The raw token lives only in the returned URL: never in the audit trail.
  audit: (_input, out) => [
    {
      entityType: 'INVITE',
      entityId: out.inviteId,
      after: { roles: out.roles, email: out.email, expiresAt: out.expiresAt },
    },
  ],
  copilot: { expose: true },
});

export const inviteAccept = defineCommand({
  name: 'invite.accept',
  tier: 'WRITE',
  scope: 'USER',
  roles: 'ANY_MEMBER',
  input: InviteAcceptInput,
  output: InviteAcceptOutput.extend({ inviteId: z.uuid() }),
  describe: {
    en: 'Accept an invitation to join an organisation',
    hi: 'संगठन में शामिल होने का निमंत्रण स्वीकार करें',
    mr: 'संस्थेत सामील होण्याचे आमंत्रण स्वीकारा',
  },
  copilot: { expose: false },
  handler: async (ctx, input, tx) => {
    const invite = await tx.invite.findUnique({
      where: { tokenHash: hashInviteToken(input.token) },
      include: { org: { select: { isSandbox: true } } },
    });
    if (!invite) throw new AppError('E_NOT_FOUND', { message: 'Invite not found.' });
    if (invite.acceptedAt) throw new AppError('E_INVITE_USED');
    if (invite.expiresAt.getTime() <= Date.now()) throw new AppError('E_INVITE_EXPIRED');

    if (invite.email) {
      const me = await tx.user.findUniqueOrThrow({
        where: { id: ctx.user.id },
        select: { email: true },
      });
      if (me.email.toLowerCase() !== invite.email) throw new AppError('E_INVITE_EMAIL_MISMATCH');
    }

    // Sandbox and real memberships never mix (SDD §14).
    const sandbox = await userIsSandbox(tx, ctx.user.id);
    if (sandbox !== null && sandbox !== invite.org.isSandbox) {
      throw new AppError('E_FORBIDDEN', {
        message: 'Sandbox and real workspaces cannot be mixed.',
      });
    }

    // Single use, even under concurrency: only one transaction can flip acceptedAt from NULL.
    const claimed = await tx.invite.updateMany({
      where: { id: invite.id, acceptedAt: null },
      data: { acceptedAt: new Date(), acceptedBy: ctx.user.id },
    });
    if (claimed.count === 0) throw new AppError('E_INVITE_USED');

    const existing = await tx.membership.findUnique({
      where: { orgId_userId: { orgId: invite.orgId, userId: ctx.user.id } },
    });
    const membership = existing
      ? await tx.membership.update({
          where: { id: existing.id },
          data: { roles: [...new Set([...existing.roles, ...invite.roles])], status: 'ACTIVE' },
        })
      : await tx.membership.create({
          data: { id: uuidv7(), orgId: invite.orgId, userId: ctx.user.id, roles: invite.roles },
        });

    return { orgId: invite.orgId, membership: toMembershipDTO(membership), inviteId: invite.id };
  },
  audit: (_input, out) => [
    {
      entityType: 'INVITE',
      entityId: out.inviteId,
      orgId: out.orgId,
      after: { acceptedBy: out.membership.userId },
    },
    {
      entityType: 'MEMBERSHIP',
      entityId: out.membership.id,
      orgId: out.orgId,
      after: out.membership,
    },
  ],
});

export const memberUpdateRoles = defineCommand({
  name: 'member.updateRoles',
  tier: 'WRITE',
  roles: ADMIN,
  input: MemberUpdateRolesInput,
  output: MembershipDTO.extend({ before: MembershipDTO }),
  describe: {
    en: "Change a member's roles",
    hi: 'किसी सदस्य की भूमिकाएँ बदलें',
    mr: 'सदस्याच्या भूमिका बदला',
  },
  criticalFields: ['userId', 'roles'],
  handler: async (ctx, input, tx) => {
    const before = await tx.membership.findUnique({
      where: { orgId_userId: { orgId: ctx.orgId, userId: input.userId } },
    });
    if (!before) throw new AppError('E_NOT_FOUND', { message: 'Member not found.' });
    if (before.roles.includes('ORG_ADMIN') && !input.roles.includes('ORG_ADMIN')) {
      await assertAdminRemains(tx, ctx.orgId, input.userId);
    }
    const after = await tx.membership.update({
      where: { id: before.id },
      data: { roles: input.roles },
    });
    return { ...toMembershipDTO(after), before: toMembershipDTO(before) };
  },
  audit: (_input, out) => {
    const { before, ...after } = out;
    return [{ entityType: 'MEMBERSHIP', entityId: out.id, before, after }];
  },
  copilot: { expose: true },
});

export const memberSuspend = defineCommand({
  name: 'member.suspend',
  tier: 'WRITE',
  roles: ADMIN,
  input: MemberSuspendInput,
  output: MembershipDTO.extend({ before: MembershipDTO }),
  describe: {
    en: 'Suspend a member of your organisation',
    hi: 'अपने संगठन के किसी सदस्य को निलंबित करें',
    mr: 'तुमच्या संस्थेतील सदस्याला निलंबित करा',
  },
  criticalFields: ['userId'],
  handler: async (ctx, input, tx) => {
    const before = await tx.membership.findUnique({
      where: { orgId_userId: { orgId: ctx.orgId, userId: input.userId } },
    });
    if (!before) throw new AppError('E_NOT_FOUND', { message: 'Member not found.' });
    if (before.roles.includes('ORG_ADMIN')) await assertAdminRemains(tx, ctx.orgId, input.userId);
    const after = await tx.membership.update({
      where: { id: before.id },
      data: { status: 'SUSPENDED' },
    });
    return { ...toMembershipDTO(after), before: toMembershipDTO(before) };
  },
  audit: (_input, out) => {
    const { before, ...after } = out;
    return [{ entityType: 'MEMBERSHIP', entityId: out.id, before, after }];
  },
  copilot: { expose: true },
});

// ───────────── Partner links ─────────────

export const partnerRequest = defineCommand({
  name: 'partner.request',
  tier: 'WRITE',
  roles: ADMIN,
  input: PartnerRequestInput,
  output: PartnerLinkDTO,
  describe: {
    en: 'Ask another organisation to become a partner',
    hi: 'किसी दूसरे संगठन से साझेदार बनने का अनुरोध करें',
    mr: 'दुसऱ्या संस्थेला भागीदार होण्याची विनंती करा',
  },
  criticalFields: ['orgSlug'],
  handler: async (ctx, input, tx) => {
    const [me, other] = await inOrder([
      tx.organization.findUniqueOrThrow({ where: { id: ctx.orgId }, select: { isSandbox: true } }),
      tx.organization.findUnique({
        where: { slug: input.orgSlug },
        select: { id: true, isSandbox: true },
      }),
    ]);
    if (!other) throw new AppError('E_NOT_FOUND', { message: 'No organisation with that slug.' });
    if (other.id === ctx.orgId) {
      throw new AppError('E_VALIDATION', {
        message: 'An organisation cannot partner with itself.',
        field: 'orgSlug',
      });
    }
    // Sandbox orgs never partner with real ones (SDD §14).
    if (other.isSandbox !== me.isSandbox) {
      throw new AppError('E_FORBIDDEN', {
        message: 'Sandbox and real organisations cannot partner.',
      });
    }

    const [a, b] = orderedPair(ctx.orgId, other.id);
    const existing = await tx.partnerLink.findUnique({
      where: { orgAId_orgBId: { orgAId: a, orgBId: b } },
    });
    if (existing && existing.status !== 'REVOKED') {
      throw new AppError('E_ALREADY_EXISTS', {
        message: `A ${existing.status.toLowerCase()} partner link already exists.`,
      });
    }
    const link = existing
      ? await tx.partnerLink.update({
          where: { id: existing.id },
          data: {
            status: 'PENDING',
            requestedByOrg: ctx.orgId,
            createdAt: new Date(),
            decidedAt: null,
          },
        })
      : await tx.partnerLink.create({
          data: {
            id: uuidv7(),
            orgAId: a,
            orgBId: b,
            status: 'PENDING',
            requestedByOrg: ctx.orgId,
          },
        });
    return toPartnerLinkDTO(link);
  },
  audit: (_input, out) => [{ entityType: 'PARTNER_LINK', entityId: out.id, after: out }],
  copilot: { expose: true },
});

export const partnerRespond = defineCommand({
  name: 'partner.respond',
  tier: 'WRITE',
  roles: ADMIN,
  input: PartnerRespondInput,
  output: PartnerLinkDTO,
  describe: {
    en: 'Accept or decline a partner request sent to your organisation',
    hi: 'अपने संगठन को भेजा गया साझेदारी अनुरोध स्वीकार या अस्वीकार करें',
    mr: 'तुमच्या संस्थेला आलेली भागीदारी विनंती स्वीकारा किंवा नाकारा',
  },
  criticalFields: ['linkId', 'accept'],
  handler: async (ctx, input, tx) => {
    const link = await tx.partnerLink.findUnique({ where: { id: input.linkId } });
    const isParty = link && (link.orgAId === ctx.orgId || link.orgBId === ctx.orgId);
    if (!link || !isParty)
      throw new AppError('E_NOT_FOUND', { message: 'Partner link not found.' });
    if (link.status !== 'PENDING') {
      throw new AppError('E_CONFLICT_VERSION', { message: 'This request is no longer pending.' });
    }
    if (link.requestedByOrg === ctx.orgId) {
      throw new AppError('E_FORBIDDEN', {
        message: 'The other organisation must respond to your request.',
      });
    }
    const updated = await tx.partnerLink.update({
      where: { id: link.id },
      data: { status: input.accept ? 'ACTIVE' : 'REVOKED', decidedAt: new Date() },
    });
    return toPartnerLinkDTO(updated);
  },
  audit: (_input, out) => [{ entityType: 'PARTNER_LINK', entityId: out.id, after: out }],
  copilot: { expose: true },
});

export const partnerRevoke = defineCommand({
  name: 'partner.revoke',
  tier: 'WRITE',
  roles: ADMIN,
  input: PartnerRevokeInput,
  output: PartnerLinkDTO,
  describe: {
    en: 'End a partnership (or withdraw a pending request)',
    hi: 'साझेदारी समाप्त करें (या लंबित अनुरोध वापस लें)',
    mr: 'भागीदारी संपवा (किंवा प्रलंबित विनंती मागे घ्या)',
  },
  criticalFields: ['linkId'],
  handler: async (ctx, input, tx) => {
    const link = await tx.partnerLink.findUnique({ where: { id: input.linkId } });
    const isParty = link && (link.orgAId === ctx.orgId || link.orgBId === ctx.orgId);
    if (!link || !isParty)
      throw new AppError('E_NOT_FOUND', { message: 'Partner link not found.' });
    if (link.status === 'REVOKED') {
      throw new AppError('E_CONFLICT_VERSION', {
        message: 'This partner link is already revoked.',
      });
    }
    const updated = await tx.partnerLink.update({
      where: { id: link.id },
      data: { status: 'REVOKED', decidedAt: new Date() },
    });
    return toPartnerLinkDTO(updated);
  },
  audit: (_input, out) => [{ entityType: 'PARTNER_LINK', entityId: out.id, after: out }],
  copilot: { expose: true },
});
