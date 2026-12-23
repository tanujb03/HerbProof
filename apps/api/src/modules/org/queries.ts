// Org queries (SDD §12.4): me, org.members, partner.list.
import { z } from 'zod';

import { MeOutput, OrgMembersOutput, PartnerListOutput } from '@herbproof/shared';

import { defineQuery } from '../../core/command/defineQuery.js';

export const me = defineQuery({
  name: 'me',
  scope: 'USER',
  roles: 'ANY_MEMBER',
  input: z.object({}),
  output: MeOutput,
  describe: {
    en: 'Who am I, and which organisations am I in?',
    hi: 'मैं कौन हूँ, और मैं किन संगठनों में हूँ?',
    mr: 'मी कोण आहे, आणि मी कोणत्या संस्थांमध्ये आहे?',
  },
  handler: async (ctx, _input, db) => {
    const user = await db.user.findUniqueOrThrow({
      where: { id: ctx.user.id },
      select: {
        id: true,
        name: true,
        email: true,
        locale: true,
        theme: true,
        voiceEnabled: true,
        tourStep: true,
      },
    });
    const memberships = await db.membership.findMany({
      where: { userId: ctx.user.id },
      orderBy: { createdAt: 'asc' },
      select: {
        roles: true,
        status: true,
        org: {
          select: {
            id: true,
            name: true,
            slug: true,
            kinds: true,
            isSandbox: true,
            district: true,
            state: true,
            gstin: true,
          },
        },
      },
    });
    return {
      user: { ...user, theme: user.theme as 'light' | 'dark' | 'system' },
      memberships: memberships.map((m) => ({
        orgId: m.org.id,
        orgName: m.org.name,
        orgSlug: m.org.slug,
        kinds: m.org.kinds,
        isSandbox: m.org.isSandbox,
        district: m.org.district,
        state: m.org.state,
        gstin: m.org.gstin,
        roles: m.roles,
        status: m.status,
      })),
    };
  },
  copilot: { expose: true },
});

export const orgMembers = defineQuery({
  name: 'org.members',
  roles: 'ANY_MEMBER',
  input: z.object({}),
  output: OrgMembersOutput,
  describe: {
    en: 'List the members of your organisation and their roles',
    hi: 'अपने संगठन के सदस्यों और उनकी भूमिकाओं की सूची',
    mr: 'तुमच्या संस्थेतील सदस्य आणि त्यांच्या भूमिकांची यादी',
  },
  handler: async (ctx, _input, db) => {
    const rows = await db.membership.findMany({
      where: { orgId: ctx.orgId },
      orderBy: { createdAt: 'asc' },
      select: {
        id: true,
        roles: true,
        status: true,
        createdAt: true,
        user: { select: { id: true, name: true, email: true } },
      },
    });
    return {
      items: rows.map((r) => ({
        membershipId: r.id,
        userId: r.user.id,
        name: r.user.name,
        email: r.user.email,
        roles: r.roles,
        status: r.status,
        joinedAt: r.createdAt.toISOString(),
      })),
    };
  },
  copilot: { expose: true },
});

export const partnerList = defineQuery({
  name: 'partner.list',
  roles: 'ANY_MEMBER',
  input: z.object({}),
  output: PartnerListOutput,
  describe: {
    en: 'List partner organisations and pending partner requests',
    hi: 'साझेदार संगठनों और लंबित अनुरोधों की सूची',
    mr: 'भागीदार संस्था आणि प्रलंबित विनंत्यांची यादी',
  },
  handler: async (ctx, _input, db) => {
    const partner = { select: { id: true, slug: true, name: true, kinds: true } } as const;
    const links = await db.partnerLink.findMany({
      where: { OR: [{ orgAId: ctx.orgId }, { orgBId: ctx.orgId }] },
      orderBy: { createdAt: 'desc' },
      include: { orgA: partner, orgB: partner },
    });
    return {
      items: links.map((l) => ({
        id: l.id,
        status: l.status,
        direction: l.requestedByOrg === ctx.orgId ? ('OUTGOING' as const) : ('INCOMING' as const),
        partner: l.orgAId === ctx.orgId ? l.orgB : l.orgA,
        createdAt: l.createdAt.toISOString(),
        decidedAt: l.decidedAt?.toISOString() ?? null,
      })),
    };
  },
  copilot: { expose: true },
});
