// Orgs, memberships, invites and partner links (SDD §4, §12.4, §14, R12, R15).
import request from 'supertest';
import { v7 as uuidv7 } from 'uuid';
import { beforeAll, describe, expect, it } from 'vitest';

import { MANIFEST, type OrgDTO } from '@herbproof/shared';

import { createApp } from '../src/app.js';
import { canSeeLot } from '../src/core/authz/policies.js';
import { prisma } from '../src/db/prisma.js';

import { client, errorCode, signUpAndIn, type ApiOk, type TestUser } from './helpers/http.js';

import type { Ctx } from '../src/core/command/types.js';
import type { Express } from 'express';

let app: Express;

beforeAll(() => {
  app = createApp();
});

async function createOrg(user: TestUser, name: string, kinds: string[]): Promise<OrgDTO> {
  const res = await client(app, user).cmd('org.create', { name, kinds });
  expect(res.status, JSON.stringify(res.body)).toBe(200);
  return (res.body as ApiOk<{ org: OrgDTO }>).data.org;
}

async function invite(admin: TestUser, orgId: string, body: { roles: string[]; email?: string }) {
  const res = await client(app, admin).cmd('member.invite', body, orgId);
  expect(res.status, JSON.stringify(res.body)).toBe(200);
  const data = (res.body as ApiOk<{ url: string; inviteId: string }>).data;
  return { ...data, token: data.url.replace('/invite/', '') };
}

describe('org.create', () => {
  it('makes the creator ORG_ADMIN plus the roles implied by the kinds, and audits both rows', async () => {
    const asha = await signUpAndIn(app, 'Asha');
    const res = await client(app, asha).cmd('org.create', {
      name: 'Shree Ram Herbs',
      kinds: ['COLLECTOR', 'LAB'],
    });
    expect(res.status).toBe(200);
    const { org, membership } = (
      res.body as ApiOk<{ org: OrgDTO; membership: { roles: string[] } }>
    ).data;
    expect(org.slug).toMatch(/^shree-ram-herbs-[a-z2-7]{4}$/);
    expect(membership.roles.sort()).toEqual([
      'COLLECTOR',
      'LAB_SIGNATORY',
      'LAB_TECH',
      'ORG_ADMIN',
    ]);

    const audits = await prisma.auditEvent.findMany({
      where: { command: 'org.create', orgId: org.id },
    });
    expect(audits.map((a) => a.entityType).sort()).toEqual(['MEMBERSHIP', 'ORGANIZATION']);

    const me = await client(app, asha).query('me');
    expect((me.body as ApiOk<{ memberships: { orgId: string }[] }>).data.memberships).toEqual([
      expect.objectContaining({ orgId: org.id, orgName: 'Shree Ram Herbs' }),
    ]);
  });

  it('rejects empty kinds', async () => {
    const u = await signUpAndIn(app);
    const res = await client(app, u).cmd('org.create', { name: 'X', kinds: [] });
    expect(res.status).toBe(400);
  });
});

describe('invite lifecycle', () => {
  let admin: TestUser;
  let orgId: string;

  beforeAll(async () => {
    admin = await signUpAndIn(app, 'Admin');
    orgId = (await createOrg(admin, 'Processor Co', ['PROCESSOR'])).id;
  });

  it('accepts once, shows a public preview, and never stores or audits the raw token', async () => {
    const sunil = await signUpAndIn(app, 'Sunil');
    const inv = await invite(admin, orgId, {
      roles: ['PROCESSOR'],
      email: sunil.email.toUpperCase(),
    });

    const preview = await request(app).get(`/api/public/invites/${inv.token}`);
    expect(preview.status).toBe(200);
    expect(preview.body).toMatchObject({
      ok: true,
      data: {
        orgName: 'Processor Co',
        roles: ['PROCESSOR'],
        inviterName: 'Admin',
        status: 'PENDING',
      },
    });

    const stored = await prisma.invite.findUniqueOrThrow({ where: { id: inv.inviteId } });
    expect(stored.tokenHash).not.toContain(inv.token);
    const audits = await prisma.auditEvent.findMany({ where: { command: 'member.invite' } });
    expect(JSON.stringify(audits.map((a) => a.after))).not.toContain(inv.token);

    const accepted = await client(app, sunil).cmd('invite.accept', { token: inv.token });
    expect(accepted.status, JSON.stringify(accepted.body)).toBe(200);
    expect(
      (accepted.body as ApiOk<{ membership: { roles: string[] } }>).data.membership.roles,
    ).toEqual(['PROCESSOR']);

    // Reused, by anyone → E_INVITE_USED.
    const again = await client(app, sunil).cmd('invite.accept', { token: inv.token });
    expect(errorCode(again)).toBe('E_INVITE_USED');

    const after = await request(app).get(`/api/public/invites/${inv.token}`);
    expect((after.body as ApiOk<{ status: string }>).data.status).toBe('ACCEPTED');

    // The new member can now act in the org with the invited roles.
    const members = await client(app, sunil).query('org.members', {}, orgId);
    expect(members.status).toBe(200);
  });

  it('rejects an expired invite', async () => {
    const u = await signUpAndIn(app);
    const inv = await invite(admin, orgId, { roles: ['PROCESSOR'] });
    await prisma.invite.update({
      where: { id: inv.inviteId },
      data: { expiresAt: new Date(Date.now() - 1000) },
    });
    const res = await client(app, u).cmd('invite.accept', { token: inv.token });
    expect(res.status).toBe(422);
    expect(errorCode(res)).toBe('E_INVITE_EXPIRED');
    const preview = await request(app).get(`/api/public/invites/${inv.token}`);
    expect((preview.body as ApiOk<{ status: string }>).data.status).toBe('EXPIRED');
  });

  it('rejects an invite addressed to another email', async () => {
    const u = await signUpAndIn(app);
    const inv = await invite(admin, orgId, {
      roles: ['PROCESSOR'],
      email: 'someone-else@test.local',
    });
    const res = await client(app, u).cmd('invite.accept', { token: inv.token });
    expect(res.status).toBe(403);
    expect(errorCode(res)).toBe('E_INVITE_EMAIL_MISMATCH');
    expect(await prisma.membership.count({ where: { orgId, userId: u.userId } })).toBe(0);
  });

  it('404s an unknown token (API and public preview)', async () => {
    const u = await signUpAndIn(app);
    const fake = 'x'.repeat(43);
    expect(errorCode(await client(app, u).cmd('invite.accept', { token: fake }))).toBe(
      'E_NOT_FOUND',
    );
    expect((await request(app).get(`/api/public/invites/${fake}`)).status).toBe(404);
  });
});

describe('members', () => {
  it('keeps at least one active admin', async () => {
    const admin = await signUpAndIn(app);
    const orgId = (await createOrg(admin, 'Solo', ['COLLECTOR'])).id;
    const api = client(app, admin);

    const demote = await api.cmd(
      'member.updateRoles',
      { userId: admin.userId, roles: ['COLLECTOR'] },
      orgId,
    );
    expect(errorCode(demote)).toBe('E_LAST_ADMIN');
    const suspend = await api.cmd('member.suspend', { userId: admin.userId }, orgId);
    expect(errorCode(suspend)).toBe('E_LAST_ADMIN');
  });

  it('a suspended member loses access; only admins can manage members', async () => {
    const admin = await signUpAndIn(app);
    const orgId = (await createOrg(admin, 'Team', ['PROCESSOR'])).id;
    const worker = await signUpAndIn(app);
    const inv = await invite(admin, orgId, { roles: ['PROCESSOR'] });
    await client(app, worker).cmd('invite.accept', { token: inv.token });

    const notAdmin = await client(app, worker).cmd(
      'member.updateRoles',
      { userId: worker.userId, roles: ['ORG_ADMIN'] },
      orgId,
    );
    expect(notAdmin.status).toBe(403);

    const s = await client(app, admin).cmd('member.suspend', { userId: worker.userId }, orgId);
    expect(s.status).toBe(200);
    const blocked = await client(app, worker).query('org.members', {}, orgId);
    expect(blocked.status).toBe(403);
  });
});

describe('partner links', () => {
  it('request → accept → list → revoke → request again', async () => {
    const aAdmin = await signUpAndIn(app);
    const bAdmin = await signUpAndIn(app);
    const a = await createOrg(aAdmin, 'Collector A', ['COLLECTOR']);
    const b = await createOrg(bAdmin, 'Processor B', ['PROCESSOR']);
    const apiA = client(app, aAdmin);
    const apiB = client(app, bAdmin);

    const req1 = await apiA.cmd('partner.request', { orgSlug: b.slug }, a.id);
    expect(req1.status, JSON.stringify(req1.body)).toBe(200);
    const link = (
      req1.body as ApiOk<{ id: string; status: string; orgAId: string; orgBId: string }>
    ).data;
    expect(link.status).toBe('PENDING');
    expect(link.orgAId < link.orgBId).toBe(true);

    expect(errorCode(await apiA.cmd('partner.request', { orgSlug: b.slug }, a.id))).toBe(
      'E_ALREADY_EXISTS',
    );
    expect(
      (await apiA.cmd('partner.respond', { linkId: link.id, accept: true }, a.id)).status,
    ).toBe(403);

    const accepted = await apiB.cmd('partner.respond', { linkId: link.id, accept: true }, b.id);
    expect((accepted.body as ApiOk<{ status: string }>).data.status).toBe('ACTIVE');

    const listA = (await apiA.query('partner.list', {}, a.id)).body as ApiOk<{
      items: { direction: string; partner: { id: string } }[];
    }>;
    const listB = (await apiB.query('partner.list', {}, b.id)).body as ApiOk<{
      items: { direction: string; partner: { id: string } }[];
    }>;
    expect(listA.data.items).toHaveLength(1);
    expect(listA.data.items).toMatchObject([{ direction: 'OUTGOING', partner: { id: b.id } }]);
    expect(listB.data.items).toHaveLength(1);
    expect(listB.data.items).toMatchObject([{ direction: 'INCOMING', partner: { id: a.id } }]);

    const revoked = await apiB.cmd('partner.revoke', { linkId: link.id }, b.id);
    expect((revoked.body as ApiOk<{ status: string }>).data.status).toBe('REVOKED');
    expect(errorCode(await apiB.cmd('partner.revoke', { linkId: link.id }, b.id))).toBe(
      'E_CONFLICT_VERSION',
    );

    const again = await apiB.cmd('partner.request', { orgSlug: a.slug }, b.id);
    expect((again.body as ApiOk<{ id: string; status: string }>).data).toMatchObject({
      id: link.id,
      status: 'PENDING',
    });
  });

  it('rejects self-partnering, unknown slugs and links the org is not part of', async () => {
    const admin = await signUpAndIn(app);
    const org = await createOrg(admin, 'Self', ['COLLECTOR']);
    const api = client(app, admin);
    expect((await api.cmd('partner.request', { orgSlug: org.slug }, org.id)).status).toBe(400);
    expect(errorCode(await api.cmd('partner.request', { orgSlug: 'nope-zzzz' }, org.id))).toBe(
      'E_NOT_FOUND',
    );
    expect(errorCode(await api.cmd('partner.revoke', { linkId: uuidv7() }, org.id))).toBe(
      'E_NOT_FOUND',
    );
  });
});

describe('sandbox isolation (SDD §14)', () => {
  it('sandbox and real orgs cannot partner, and sandbox users cannot create orgs or act in real ones', async () => {
    const realAdmin = await signUpAndIn(app);
    const real = await createOrg(realAdmin, 'Real Org', ['MANUFACTURER']);

    const sandboxUser = await signUpAndIn(app);
    const sandbox = await createOrg(sandboxUser, 'Sandbox Org', ['PROCESSOR']);
    await prisma.organization.update({ where: { id: sandbox.id }, data: { isSandbox: true } });

    const req = await client(app, sandboxUser).cmd(
      'partner.request',
      { orgSlug: real.slug },
      sandbox.id,
    );
    expect(req.status).toBe(403);

    const create = await client(app, sandboxUser).cmd('org.create', {
      name: 'Escape',
      kinds: ['COLLECTOR'],
    });
    expect(create.status).toBe(403);

    // Even with a (planted) membership in a real org, a sandbox user can't act there.
    await prisma.membership.create({
      data: { id: uuidv7(), orgId: real.id, userId: sandboxUser.userId, roles: ['QA_MANAGER'] },
    });
    const act = await client(app, sandboxUser).query('org.members', {}, real.id);
    expect(act.status).toBe(403);
  });
});

describe('a non-member gets 403 for every org-scoped command and query (R12)', () => {
  const orgScoped = [...MANIFEST.commands, ...MANIFEST.queries].filter((d) => d.scope === 'ORG');

  it('has entries to check (manifest.test.ts keeps the manifest equal to the registry)', () => {
    expect(orgScoped.length).toBeGreaterThan(0);
  });

  it.each(orgScoped.map((d) => [d.name, d.tier] as const))('%s', async (name, tier) => {
    const owner = await signUpAndIn(app);
    const org = await createOrg(owner, 'Target', ['PROCESSOR']);
    const outsider = await signUpAndIn(app);
    const api = client(app, outsider);
    const res =
      tier === 'READ' ? await api.query(name, {}, org.id) : await api.cmd(name, {}, org.id);
    expect(res.status).toBe(403);
    expect(errorCode(res)).toBe('E_FORBIDDEN');
  });
});

describe('canSeeLot (SDD §4.4)', () => {
  it('holder/origin yes; partner via transfer yes; revoked partner no; investigation raiser yes; stranger no', async () => {
    const u = await signUpAndIn(app);
    const mk = async (name: string) => (await createOrg(u, name, ['PROCESSOR'])).id;
    const [holder, receiver, investigator, stranger] = await Promise.all([
      mk('H'),
      mk('R'),
      mk('I'),
      mk('S'),
    ]);
    const material = await prisma.material.create({
      data: { id: uuidv7(), botanicalName: `Bacopa ${uuidv7()}`, plantPart: 'WHOLE_PLANT' },
    });
    const lot = await prisma.lot.create({
      data: {
        id: uuidv7(),
        code: `LOT-T-${uuidv7()}`,
        holderOrgId: holder,
        originOrgId: holder,
        materialId: material.id,
        form: 'FRESH',
        qtyG: 1000n,
        initialQtyG: 1000n,
        status: 'ACTIVE',
        originType: 'SOURCE',
        declaredBy: u.userId,
      },
    });
    await prisma.transfer.create({
      data: {
        id: uuidv7(),
        code: `TR-T-${uuidv7()}`,
        lotId: lot.id,
        fromOrgId: holder,
        toOrgId: receiver,
        dispatchedG: 1000n,
        dispatchedBy: u.userId,
      },
    });
    const [a, b] = holder < receiver ? [holder, receiver] : [receiver, holder];
    const link = await prisma.partnerLink.create({
      data: { id: uuidv7(), orgAId: a, orgBId: b, status: 'ACTIVE', requestedByOrg: holder },
    });
    await prisma.investigationFlag.create({
      data: {
        id: uuidv7(),
        lotId: lot.id,
        raisedByOrgId: investigator,
        raisedByUserId: u.userId,
        rootLotId: lot.id,
        reason: 'test',
      },
    });

    const ctx = (orgId: string) => ({ orgId }) as Ctx;
    expect(await canSeeLot(prisma, ctx(holder), lot.id)).toBe(true);
    expect(await canSeeLot(prisma, ctx(receiver), lot.id)).toBe(true);
    expect(await canSeeLot(prisma, ctx(investigator), lot.id)).toBe(true);
    expect(await canSeeLot(prisma, ctx(stranger), lot.id)).toBe(false);
    expect(await canSeeLot(prisma, ctx(holder), uuidv7())).toBe(false);

    await prisma.partnerLink.update({ where: { id: link.id }, data: { status: 'REVOKED' } });
    expect(await canSeeLot(prisma, ctx(receiver), lot.id)).toBe(false);
  });
});
