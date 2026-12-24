// Transfers against Postgres (SDD §9.2, §10 Transfer, §13.2): partner rule, receive math,
// conflicts, holder change, notifications, visibility.
import { v7 as uuidv7 } from 'uuid';
import { beforeAll, describe, expect, it } from 'vitest';

import '../src/modules/index.js';
import { orderedPair } from '../src/core/authz/policies.js';
import { runCommand, runQuery } from '../src/core/command/runner.js';
import { AppError } from '../src/core/errors/AppError.js';
import { prisma } from '../src/db/prisma.js';

import type { Ctx } from '../src/core/command/types.js';
import type { Role } from '../src/generated/prisma/enums.js';
import type { TransferDTO } from '@herbproof/shared';

interface Actor {
  orgId: string;
  userId: string;
}

let materialId: string;

async function newActor(name = 'Org'): Promise<Actor> {
  const userId = uuidv7();
  await prisma.user.create({ data: { id: userId, name: 'T', email: `tr-${userId}@test.local` } });
  const orgId = uuidv7();
  await prisma.organization.create({
    data: { id: orgId, slug: `tr-${orgId}`, name, kinds: ['PROCESSOR'], createdBy: userId },
  });
  return { orgId, userId };
}

const ctxOf = (a: Actor, roles: Role[] = ['PROCESSOR']): Ctx => ({
  requestId: uuidv7(),
  user: { id: a.userId, name: 'T', locale: 'en' },
  orgId: a.orgId,
  roles,
  isSandbox: false,
  via: 'UI',
});

async function partner(a: Actor, b: Actor, status: 'ACTIVE' | 'PENDING' | 'REVOKED' = 'ACTIVE') {
  const [orgAId, orgBId] = orderedPair(a.orgId, b.orgId);
  await prisma.partnerLink.create({
    data: { id: uuidv7(), orgAId, orgBId, status, requestedByOrg: a.orgId },
  });
}

async function makeLot(a: Actor, qtyG: bigint, over: Record<string, unknown> = {}) {
  return prisma.lot.create({
    data: {
      id: uuidv7(),
      code: `LOT-TR-${uuidv7().slice(-8)}`,
      holderOrgId: a.orgId,
      originOrgId: a.orgId,
      materialId,
      form: 'DRIED_WHOLE',
      qtyG,
      initialQtyG: qtyG,
      status: 'ACTIVE',
      originType: 'SOURCE',
      declaredBy: a.userId,
      collectorNames: ['Private Person'],
      notes: 'internal note',
      ...over,
    },
  });
}

async function codeOf(p: Promise<unknown>): Promise<string> {
  try {
    await p;
    return 'OK';
  } catch (e) {
    return e instanceof AppError ? e.code : `OTHER:${String(e)}`;
  }
}

async function dispatch(from: Actor, to: Actor, lotId: string) {
  const res = await runCommand(
    'transfer.dispatch',
    { lotId, toOrgId: to.orgId, carrierRef: 'MH-15 AB 1234' },
    ctxOf(from),
  );
  return res.data as TransferDTO;
}

beforeAll(async () => {
  materialId = (
    await prisma.material.create({
      data: {
        id: uuidv7(),
        botanicalName: `Withania translata${uuidv7().slice(-6)}`,
        plantPart: 'ROOT',
      },
    })
  ).id;
});

describe('transfer.dispatch', () => {
  it('needs an ACTIVE partner link (none, PENDING or REVOKED → E_PARTNER_REQUIRED)', async () => {
    const a = await newActor();
    const [none, pending, revoked] = [await newActor(), await newActor(), await newActor()];
    await partner(a, pending, 'PENDING');
    await partner(a, revoked, 'REVOKED');
    const lot = await makeLot(a, 10_000n);
    for (const to of [none, pending, revoked]) {
      expect(
        await codeOf(
          runCommand('transfer.dispatch', { lotId: lot.id, toOrgId: to.orgId }, ctxOf(a)),
        ),
      ).toBe('E_PARTNER_REQUIRED');
    }
    expect(await prisma.lot.findUniqueOrThrow({ where: { id: lot.id } })).toMatchObject({
      status: 'ACTIVE',
    });
  });

  it('moves the whole lot IN_TRANSIT with a TR- code and notifies the receiver; the holder is unchanged until receipt', async () => {
    const [a, b] = [await newActor('Sender'), await newActor('Receiver')];
    await partner(a, b);
    const lot = await makeLot(a, 185_000n);
    const t = await dispatch(a, b, lot.id);
    expect(t).toMatchObject({
      status: 'DISPATCHED',
      direction: 'OUTGOING',
      dispatchedKg: '185.000',
      carrierRef: 'MH-15 AB 1234',
    });
    expect(t.code).toMatch(/^TR-\d{4}-\d{6}$/);
    expect(await prisma.lot.findUniqueOrThrow({ where: { id: lot.id } })).toMatchObject({
      status: 'IN_TRANSIT',
      holderOrgId: a.orgId,
      qtyG: 185_000n,
    });
    expect(
      await prisma.notification.count({
        where: { orgId: b.orgId, type: 'TRANSFER_INCOMING', entityId: t.id },
      }),
    ).toBe(1);
    // R6: a lot in transit can't be used or dispatched again.
    expect(
      await codeOf(runCommand('operation.split', { lotId: lot.id, outputsKg: ['1'] }, ctxOf(a))),
    ).toBe('E_LOT_NOT_USABLE');
    expect(
      await codeOf(runCommand('transfer.dispatch', { lotId: lot.id, toOrgId: b.orgId }, ctxOf(a))),
    ).toBe('E_LOT_NOT_USABLE');
  });

  it('refuses unusable lots, foreign lots and sending to yourself', async () => {
    const [a, b] = [await newActor(), await newActor()];
    await partner(a, b);
    const quarantined = await makeLot(a, 1_000n, { status: 'QUARANTINED' });
    const recalled = await makeLot(a, 1_000n, { recalledAt: new Date() });
    const theirs = await makeLot(b, 1_000n);
    const mine = await makeLot(a, 1_000n);
    expect(
      await codeOf(
        runCommand('transfer.dispatch', { lotId: quarantined.id, toOrgId: b.orgId }, ctxOf(a)),
      ),
    ).toBe('E_LOT_NOT_USABLE');
    expect(
      await codeOf(
        runCommand('transfer.dispatch', { lotId: recalled.id, toOrgId: b.orgId }, ctxOf(a)),
      ),
    ).toBe('E_LOT_NOT_USABLE');
    expect(
      await codeOf(
        runCommand('transfer.dispatch', { lotId: theirs.id, toOrgId: b.orgId }, ctxOf(a)),
      ),
    ).toBe('E_NOT_FOUND');
    expect(
      await codeOf(runCommand('transfer.dispatch', { lotId: mine.id, toOrgId: a.orgId }, ctxOf(a))),
    ).toBe('E_VALIDATION');
  });
});

describe('transfer.receive', () => {
  it('receive math (SDD §13.2): 185 dispatched, 180 received, 4 damaged → 1 short, discrepancy, RECEIVE op with transit losses', async () => {
    const [a, b] = [await newActor('Sender'), await newActor('Receiver')];
    await partner(a, b);
    const lot = await makeLot(a, 185_000n);
    const t = await dispatch(a, b, lot.id);
    const res = await runCommand(
      'transfer.receive',
      { transferId: t.id, receivedKg: '180', damagedKg: '4', conditionNote: 'two bags torn' },
      ctxOf(b),
    );
    const out = res.data as TransferDTO;
    expect(out).toMatchObject({
      status: 'RECEIVED_WITH_DISCREPANCY',
      direction: 'INCOMING',
      received: { kg: '180.000' },
      damaged: { kg: '4.000' },
      shortage: { g: '1000', kg: '1.000' },
    });
    expect(await prisma.lot.findUniqueOrThrow({ where: { id: lot.id } })).toMatchObject({
      holderOrgId: b.orgId,
      status: 'ACTIVE',
      qtyG: 180_000n,
    });
    const op = await prisma.operation.findFirstOrThrow({
      where: { type: 'RECEIVE', orgId: b.orgId },
      include: { inputs: true, outputs: true, losses: true },
    });
    expect(op.inputs).toEqual([expect.objectContaining({ lotId: lot.id, qtyG: 185_000n })]);
    expect(op.outputs).toEqual([expect.objectContaining({ lotId: lot.id, qtyG: 180_000n })]);
    expect(op.losses.map((l) => [l.category, l.qtyG]).sort()).toEqual([
      ['TRANSIT_DAMAGE', 4_000n],
      ['TRANSIT_SHORTAGE', 1_000n],
    ]);
    expect(
      await prisma.notification.count({
        where: { orgId: a.orgId, type: 'TRANSFER_RECEIVED_WITH_DISCREPANCY', entityId: t.id },
      }),
    ).toBe(1);
    // The receiver now holds and may use the lot.
    expect(
      await codeOf(runCommand('operation.split', { lotId: lot.id, outputsKg: ['10'] }, ctxOf(b))),
    ).toBe('OK');
  });

  it('a clean receipt is RECEIVED with no losses', async () => {
    const [a, b] = [await newActor(), await newActor()];
    await partner(a, b);
    const lot = await makeLot(a, 50_000n);
    const t = await dispatch(a, b, lot.id);
    const out = (
      await runCommand('transfer.receive', { transferId: t.id, receivedKg: '50' }, ctxOf(b))
    ).data as TransferDTO;
    expect(out).toMatchObject({ status: 'RECEIVED', shortage: { g: '0' }, damaged: { g: '0' } });
    const op = await prisma.operation.findFirstOrThrow({
      where: { type: 'RECEIVE', orgId: b.orgId },
      include: { losses: true },
    });
    expect(op.losses).toHaveLength(0);
  });

  it('received + damaged > dispatched → E_QTY_EXCEEDS_AVAILABLE, nothing changes', async () => {
    const [a, b] = [await newActor(), await newActor()];
    await partner(a, b);
    const lot = await makeLot(a, 10_000n);
    const t = await dispatch(a, b, lot.id);
    expect(
      await codeOf(
        runCommand(
          'transfer.receive',
          { transferId: t.id, receivedKg: '9.5', damagedKg: '0.501' },
          ctxOf(b),
        ),
      ),
    ).toBe('E_QTY_EXCEEDS_AVAILABLE');
    expect(await prisma.transfer.findUniqueOrThrow({ where: { id: t.id } })).toMatchObject({
      status: 'DISPATCHED',
      receivedG: null,
    });
    expect(await prisma.lot.findUniqueOrThrow({ where: { id: lot.id } })).toMatchObject({
      status: 'IN_TRANSIT',
      holderOrgId: a.orgId,
    });
  });

  it('double receive → conflict (sequential and concurrent)', async () => {
    const [a, b] = [await newActor(), await newActor()];
    await partner(a, b);
    const t1 = await dispatch(a, b, (await makeLot(a, 10_000n)).id);
    await runCommand('transfer.receive', { transferId: t1.id, receivedKg: '10' }, ctxOf(b));
    expect(
      await codeOf(
        runCommand('transfer.receive', { transferId: t1.id, receivedKg: '10' }, ctxOf(b)),
      ),
    ).toBe('E_CONFLICT_VERSION');

    const t2 = await dispatch(a, b, (await makeLot(a, 10_000n)).id);
    const results = await Promise.all([
      codeOf(runCommand('transfer.receive', { transferId: t2.id, receivedKg: '10' }, ctxOf(b))),
      codeOf(
        runCommand(
          'transfer.receive',
          { transferId: t2.id, receivedKg: '9', damagedKg: '1' },
          ctxOf(b),
        ),
      ),
    ]);
    expect(results.sort()).toEqual(['E_CONFLICT_VERSION', 'OK']);
    expect(await prisma.operation.count({ where: { type: 'RECEIVE', orgId: b.orgId } })).toBe(2);
  });

  it('only the receiver may receive; a stranger gets not-found', async () => {
    const [a, b, c] = [await newActor(), await newActor(), await newActor()];
    await partner(a, b);
    const t = await dispatch(a, b, (await makeLot(a, 1_000n)).id);
    expect(
      await codeOf(runCommand('transfer.receive', { transferId: t.id, receivedKg: '1' }, ctxOf(a))),
    ).toBe('E_FORBIDDEN');
    expect(
      await codeOf(runCommand('transfer.receive', { transferId: t.id, receivedKg: '1' }, ctxOf(c))),
    ).toBe('E_NOT_FOUND');
  });

  it('evidence must belong to this transfer', async () => {
    const [a, b] = [await newActor(), await newActor()];
    await partner(a, b);
    const t = await dispatch(a, b, (await makeLot(a, 1_000n)).id);
    expect(
      await codeOf(
        runCommand(
          'transfer.receive',
          { transferId: t.id, receivedKg: '1', evidenceIds: [uuidv7()] },
          ctxOf(b),
        ),
      ),
    ).toBe('E_VALIDATION');
  });
});

describe('transfer.cancel', () => {
  it('sender cancels before receipt: lot ACTIVE again, receiver notified; only the sender may cancel', async () => {
    const [a, b] = [await newActor(), await newActor()];
    await partner(a, b);
    const lot = await makeLot(a, 5_000n);
    const t = await dispatch(a, b, lot.id);
    expect(await codeOf(runCommand('transfer.cancel', { transferId: t.id }, ctxOf(b)))).toBe(
      'E_FORBIDDEN',
    );
    const out = (await runCommand('transfer.cancel', { transferId: t.id }, ctxOf(a)))
      .data as TransferDTO;
    expect(out.status).toBe('CANCELLED');
    expect(await prisma.lot.findUniqueOrThrow({ where: { id: lot.id } })).toMatchObject({
      status: 'ACTIVE',
      holderOrgId: a.orgId,
    });
    expect(
      await prisma.notification.count({ where: { orgId: b.orgId, type: 'TRANSFER_CANCELLED' } }),
    ).toBe(1);
    // A cancelled transfer can't be received.
    expect(
      await codeOf(runCommand('transfer.receive', { transferId: t.id, receivedKg: '5' }, ctxOf(b))),
    ).toBe('E_CONFLICT_VERSION');
  });

  it('a cancel after receipt is rejected', async () => {
    const [a, b] = [await newActor(), await newActor()];
    await partner(a, b);
    const lot = await makeLot(a, 5_000n);
    const t = await dispatch(a, b, lot.id);
    await runCommand('transfer.receive', { transferId: t.id, receivedKg: '5' }, ctxOf(b));
    expect(await codeOf(runCommand('transfer.cancel', { transferId: t.id }, ctxOf(a)))).toBe(
      'E_CONFLICT_VERSION',
    );
    expect(await prisma.lot.findUniqueOrThrow({ where: { id: lot.id } })).toMatchObject({
      holderOrgId: b.orgId,
      status: 'ACTIVE',
    });
  });

  it('cancel racing receive: exactly one wins', async () => {
    const [a, b] = [await newActor(), await newActor()];
    await partner(a, b);
    const lot = await makeLot(a, 5_000n);
    const t = await dispatch(a, b, lot.id);
    const results = await Promise.all([
      codeOf(runCommand('transfer.cancel', { transferId: t.id }, ctxOf(a))),
      codeOf(runCommand('transfer.receive', { transferId: t.id, receivedKg: '5' }, ctxOf(b))),
    ]);
    expect(results.filter((r) => r === 'OK')).toHaveLength(1);
    expect(results.filter((r) => r === 'E_CONFLICT_VERSION')).toHaveLength(1);
  });
});

describe('queries', () => {
  it('list by direction; get by code; strangers see nothing; no personal lot data crosses', async () => {
    const [a, b, c] = [await newActor('A'), await newActor('B'), await newActor('C')];
    await partner(a, b);
    const t = await dispatch(a, b, (await makeLot(a, 2_000n)).id);

    const out = (await runQuery('transfer.list', { dir: 'outgoing' }, ctxOf(a))).data as {
      items: TransferDTO[];
    };
    const inc = (await runQuery('transfer.list', { dir: 'incoming' }, ctxOf(b))).data as {
      items: TransferDTO[];
    };
    expect(out.items.map((x) => x.id)).toEqual([t.id]);
    expect(inc.items.map((x) => x.id)).toEqual([t.id]);
    expect(inc.items[0]?.direction).toBe('INCOMING');
    expect(
      (
        (await runQuery('transfer.list', { dir: 'incoming' }, ctxOf(a))).data as {
          items: unknown[];
        }
      ).items,
    ).toHaveLength(0);

    const got = (await runQuery('transfer.get', { code: t.code }, ctxOf(b))).data as TransferDTO;
    expect(got.id).toBe(t.id);
    expect(JSON.stringify(got)).not.toMatch(/Private Person|internal note/);
    expect(await codeOf(runQuery('transfer.get', { code: t.code }, ctxOf(c)))).toBe('E_NOT_FOUND');
  });

  it('transfer.summary counts open and all transfers per direction', async () => {
    const [a, b] = [await newActor('A'), await newActor('B')];
    await partner(a, b);
    await dispatch(a, b, (await makeLot(a, 2_000n)).id);
    expect((await runQuery('transfer.summary', {}, ctxOf(a))).data).toEqual({
      incomingOpen: 0,
      outgoingOpen: 1,
      incomingAll: 0,
      outgoingAll: 1,
    });
    expect((await runQuery('transfer.summary', {}, ctxOf(b))).data).toEqual({
      incomingOpen: 1,
      outgoingOpen: 0,
      incomingAll: 1,
      outgoingAll: 0,
    });
  });

  it('the receiver can see the lot (shared view) while it is in transit', async () => {
    const [a, b] = [await newActor(), await newActor()];
    await partner(a, b);
    const lot = await makeLot(a, 2_000n);
    await dispatch(a, b, lot.id);
    const view = (await runQuery('lot.get', { lotId: lot.id }, ctxOf(b))).data as {
      view: string;
      code: string;
    };
    expect(view).toMatchObject({ view: 'SHARED', code: lot.code });
    expect(JSON.stringify(view)).not.toMatch(/Private Person|internal note/);
  });
});

describe('roles', () => {
  it('a LAB_TECH cannot dispatch, receive or cancel', async () => {
    const [a, b] = [await newActor(), await newActor()];
    await partner(a, b);
    const lot = await makeLot(a, 1_000n);
    expect(
      await codeOf(
        runCommand(
          'transfer.dispatch',
          { lotId: lot.id, toOrgId: b.orgId },
          ctxOf(a, ['LAB_TECH']),
        ),
      ),
    ).toBe('E_FORBIDDEN');
    const t = await dispatch(a, b, lot.id);
    expect(
      await codeOf(
        runCommand(
          'transfer.receive',
          { transferId: t.id, receivedKg: '1' },
          ctxOf(b, ['LAB_TECH']),
        ),
      ),
    ).toBe('E_FORBIDDEN');
    expect(
      await codeOf(runCommand('transfer.cancel', { transferId: t.id }, ctxOf(a, ['LAB_TECH']))),
    ).toBe('E_FORBIDDEN');
  });
});
