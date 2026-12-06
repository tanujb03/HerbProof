// Open item 7: the smoke-account cleanup removes only the P14 test accounts and their empty orgs.
import { v7 as uuidv7 } from 'uuid';
import { describe, expect, it } from 'vitest';

import { prisma } from '../src/db/prisma.js';
import { cleanupSmokeAccounts } from '../src/modules/maintenance/smokeAccounts.js';

import { lot, material, newOrg } from './helpers/world.js';

async function account(email: string) {
  const id = uuidv7();
  await prisma.user.create({ data: { id, name: 'Smoke', email } });
  return id;
}
async function orgOf(userId: string, name: string) {
  const id = uuidv7();
  await prisma.organization.create({
    data: { id, slug: `smoke-${id}`, name, kinds: ['PROCESSOR'], createdBy: userId },
  });
  await prisma.membership.create({
    data: { id: uuidv7(), orgId: id, userId, roles: ['ORG_ADMIN'] },
  });
  return id;
}

describe('cleanupSmokeAccounts', () => {
  it('dry run lists; --apply removes only the smoke accounts and their empty orgs', async () => {
    const p14 = await account(`p14-deploy-check-${uuidv7().slice(-8)}@test.local`);
    const p14Org = await orgOf(p14, 'P14 Deploy Check Org');
    await prisma.invite.create({
      data: {
        id: uuidv7(),
        orgId: p14Org,
        tokenHash: uuidv7(),
        roles: ['COLLECTOR'],
        expiresAt: new Date(Date.now() + 86_400_000),
        createdBy: p14,
      },
    });
    const smoke = await account('deploy-smoke@test.local');
    const smokeOrg = await orgOf(smoke, 'Smoke org with data');
    await lot({ orgId: smokeOrg, userId: smoke, name: 'S' }, await material(), 1_000n);
    const real = await newOrg('Real');
    const lookalike = await account('p14-deploy-check-x@example.com'); // wrong domain: never touched

    const dry = await cleanupSmokeAccounts(prisma);
    expect(dry.applied).toBe(false);
    expect(dry.users.map((u) => u.id)).toEqual([p14]);
    expect(dry.orgs.map((o) => o.id)).toEqual([p14Org]);
    expect(dry.skipped.map((s) => [s.id, s.reason])).toEqual(
      expect.arrayContaining([
        [smokeOrg, 'has data'],
        [smoke, 'member of a kept org'],
      ]),
    );
    expect(await prisma.user.count({ where: { id: p14 } })).toBe(1); // dry run deletes nothing

    await cleanupSmokeAccounts(prisma, true);
    expect(await prisma.user.count({ where: { id: p14 } })).toBe(0);
    expect(await prisma.organization.count({ where: { id: p14Org } })).toBe(0);
    expect(
      await prisma.user.count({ where: { id: { in: [smoke, lookalike, real.userId] } } }),
    ).toBe(3);
    expect(await prisma.organization.count({ where: { id: { in: [smokeOrg, real.orgId] } } })).toBe(
      2,
    );
  });
});
