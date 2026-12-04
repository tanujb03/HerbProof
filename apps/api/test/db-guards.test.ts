// DB-level guards from the domain migration (SDD §9, R3, R7). These hold even if app code is wrong.
import { v7 as uuidv7 } from 'uuid';
import { beforeAll, describe, expect, it } from 'vitest';

import { prisma } from '../src/db/prisma.js';

interface Chain {
  userId: string;
  orgId: string;
  labOrgId: string;
  specId: string;
  specVersionId: string;
  parameterId: string;
  lotId: string;
  testOrderId: string;
}

let chain: Chain;
let seq = 0;

async function makeChain(): Promise<Chain> {
  const userId = uuidv7();
  await prisma.user.create({
    data: { id: userId, name: 'Guard Tester', email: `guard-${uuidv7()}@test.local` },
  });

  const orgId = uuidv7();
  const labOrgId = uuidv7();
  await prisma.organization.createMany({
    data: [
      {
        id: orgId,
        slug: `org-${orgId}`,
        name: 'Processor',
        kinds: ['PROCESSOR'],
        createdBy: userId,
      },
      { id: labOrgId, slug: `lab-${labOrgId}`, name: 'Lab', kinds: ['LAB'], createdBy: userId },
    ],
  });

  const materialId = uuidv7();
  await prisma.material.create({
    data: { id: materialId, botanicalName: `Withania somnifera ${uuidv7()}`, plantPart: 'ROOT' },
  });

  const specId = uuidv7();
  await prisma.spec.create({
    data: { id: specId, orgId, materialId, form: 'POWDER', name: 'Demo spec' },
  });
  const specVersionId = uuidv7();
  await prisma.specVersion.create({
    data: { id: specVersionId, specId, version: 1, status: 'APPROVED', isDemo: true },
  });
  const parameterId = uuidv7();
  await prisma.specParameter.create({
    data: {
      id: parameterId,
      specVersionId,
      code: 'PB',
      name: 'Lead',
      unit: 'ppm',
      method: 'ICP-MS',
      limitType: 'MAX',
      max: '10',
      requirement: 'REQUIRED',
      displayOrder: 1,
    },
  });

  const lotId = uuidv7();
  await prisma.lot.create({
    data: {
      id: lotId,
      code: `LOT-2026-G${String(++seq)}`,
      holderOrgId: orgId,
      originOrgId: orgId,
      materialId,
      form: 'POWDER',
      qtyG: 100_000n,
      initialQtyG: 100_000n,
      status: 'ACTIVE',
      originType: 'SOURCE',
      declaredBy: userId,
    },
  });

  const operationId = uuidv7();
  await prisma.operation.create({
    data: {
      id: operationId,
      code: `OP-2026-G${String(seq)}`,
      type: 'SAMPLE',
      orgId,
      performedBy: userId,
    },
  });
  const sampleId = uuidv7();
  await prisma.sample.create({
    data: {
      id: sampleId,
      code: `SMP-2026-G${String(seq)}`,
      lotId,
      qtyG: 500n,
      operationId,
      takenBy: userId,
    },
  });

  const testOrderId = uuidv7();
  await prisma.testOrder.create({
    data: {
      id: testOrderId,
      code: `TO-2026-G${String(seq)}`,
      sampleId,
      requestingOrgId: orgId,
      labOrgId,
      specVersionId,
      requestedBy: userId,
    },
  });

  return { userId, orgId, labOrgId, specId, specVersionId, parameterId, lotId, testOrderId };
}

/** A result set with one result, saved as DRAFT and then moved to `status`. */
async function makeResultSet(status: 'DRAFT' | 'SIGNED', version: number) {
  const id = uuidv7();
  await prisma.resultSet.create({
    data: { id, testOrderId: chain.testOrderId, version, enteredBy: chain.userId },
  });
  const resultId = uuidv7();
  await prisma.result.create({
    data: {
      id: resultId,
      resultSetId: id,
      parameterId: chain.parameterId,
      valueNum: '2.5',
      unit: 'ppm',
      method: 'ICP-MS',
    },
  });
  if (status === 'SIGNED') {
    await prisma.resultSet.update({
      where: { id },
      data: { status: 'SIGNED', signedBy: chain.userId, signedAt: new Date() },
    });
  }
  return { id, resultId };
}

let rsVersion = 0;

beforeAll(async () => {
  chain = await makeChain();
});

describe('audit_event is append-only (R7)', () => {
  it('rejects UPDATE and DELETE but allows INSERT', async () => {
    const event = await prisma.auditEvent.create({
      data: {
        command: 'test.event',
        entityType: 'LOT',
        entityId: chain.lotId,
        via: 'SYSTEM',
      },
    });

    await expect(
      prisma.auditEvent.update({ where: { id: event.id }, data: { command: 'tampered' } }),
    ).rejects.toThrow(/append-only/);
    await expect(prisma.auditEvent.delete({ where: { id: event.id } })).rejects.toThrow(
      /append-only/,
    );

    const stored = await prisma.auditEvent.findUniqueOrThrow({ where: { id: event.id } });
    expect(stored.command).toBe('test.event');
  });
});

describe('signed result sets are immutable (R3)', () => {
  it('allows edits while DRAFT', async () => {
    const rs = await makeResultSet('DRAFT', ++rsVersion);
    await prisma.result.update({ where: { id: rs.resultId }, data: { valueNum: '3.1' } });
    await prisma.resultSet.update({ where: { id: rs.id }, data: { returnReason: 'typo' } });
  });

  it("rejects changing a SIGNED result set's columns", async () => {
    const rs = await makeResultSet('SIGNED', ++rsVersion);
    await expect(
      prisma.resultSet.update({
        where: { id: rs.id },
        data: { returnReason: 'edited after signing' },
      }),
    ).rejects.toThrow(/SIGNED and immutable/);
  });

  it("rejects changing a SIGNED result set's result value", async () => {
    const rs = await makeResultSet('SIGNED', ++rsVersion);
    await expect(
      prisma.result.update({ where: { id: rs.resultId }, data: { valueNum: '9.9' } }),
    ).rejects.toThrow(/cannot be changed/);
    await expect(prisma.result.delete({ where: { id: rs.resultId } })).rejects.toThrow(
      /cannot be changed/,
    );
  });

  it('rejects deleting a SIGNED result set', async () => {
    const rs = await makeResultSet('SIGNED', ++rsVersion);
    await expect(prisma.resultSet.delete({ where: { id: rs.id } })).rejects.toThrow(
      /cannot be deleted/,
    );
  });

  it('allows SIGNED → SUPERSEDED (with a row_version bump), then nothing more', async () => {
    const rs = await makeResultSet('SIGNED', ++rsVersion);
    await prisma.resultSet.update({
      where: { id: rs.id },
      data: { status: 'SUPERSEDED', rowVersion: { increment: 1 } },
    });
    const stored = await prisma.resultSet.findUniqueOrThrow({ where: { id: rs.id } });
    expect(stored.status).toBe('SUPERSEDED');

    await expect(
      prisma.resultSet.update({ where: { id: rs.id }, data: { status: 'SIGNED' } }),
    ).rejects.toThrow(/SUPERSEDED and immutable/);
  });

  it('rejects smuggling another change into the SUPERSEDED transition', async () => {
    const rs = await makeResultSet('SIGNED', ++rsVersion);
    await expect(
      prisma.resultSet.update({
        where: { id: rs.id },
        data: { status: 'SUPERSEDED', amendmentReason: 'sneaky' },
      }),
    ).rejects.toThrow(/SIGNED and immutable/);
  });
});

describe('spec versions', () => {
  it('allows at most one APPROVED version per spec', async () => {
    await expect(
      prisma.specVersion.create({
        data: { id: uuidv7(), specId: chain.specId, version: 2, status: 'APPROVED' },
      }),
    ).rejects.toThrow(/spec_one_approved|Unique constraint/);

    // A second DRAFT is fine.
    await prisma.specVersion.create({ data: { id: uuidv7(), specId: chain.specId, version: 3 } });
  });
});

describe('quantity and pair checks', () => {
  it('rejects a negative quantity', async () => {
    await expect(
      prisma.lot.update({ where: { id: chain.lotId }, data: { qtyG: -1n } }),
    ).rejects.toThrow(/lot_qty_g_nonneg|check constraint/i);
  });

  it('rejects a partner link whose pair is not ordered', async () => {
    const [low, high] =
      chain.orgId < chain.labOrgId ? [chain.orgId, chain.labOrgId] : [chain.labOrgId, chain.orgId];
    await expect(
      prisma.partnerLink.create({
        data: { id: uuidv7(), orgAId: high, orgBId: low, requestedByOrg: chain.orgId },
      }),
    ).rejects.toThrow(/partner_link_ordered_pair|check constraint/i);
  });
});
