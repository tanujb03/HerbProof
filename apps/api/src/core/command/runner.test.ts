import { v7 as uuidv7 } from 'uuid';
import { beforeAll, describe, expect, it } from 'vitest';
import { ZodError } from 'zod';

import '../../../test/fixtures/testCommands.js';
import { prisma } from '../../db/prisma.js';
import { AppError } from '../errors/AppError.js';

import { defineCommand } from './defineCommand.js';
import { runCommand, runQuery } from './runner.js';

import type { Ctx, UserCtx } from './types.js';

let userId: string;
let orgId: string;

beforeAll(async () => {
  userId = uuidv7();
  await prisma.user.create({
    data: { id: userId, name: 'Runner', email: `runner-${userId}@test.local` },
  });
  orgId = uuidv7();
  await prisma.organization.create({
    data: { id: orgId, slug: `o-${orgId}`, name: 'Org', kinds: ['COLLECTOR'], createdBy: userId },
  });
});

function ctx(overrides: Partial<Ctx> = {}): Ctx {
  return {
    requestId: uuidv7(),
    user: { id: userId, name: 'Runner', locale: 'en' },
    orgId,
    roles: ['COLLECTOR'],
    isSandbox: false,
    via: 'UI',
    ...overrides,
  };
}

async function expectCode(promise: Promise<unknown>, code: string) {
  await expect(promise).rejects.toSatisfy((e) => e instanceof AppError && e.code === code);
}

const auditCount = (command: string) => prisma.auditEvent.count({ where: { command } });

describe('registry', () => {
  it('throws at definition time on a duplicate name', () => {
    expect(() =>
      defineCommand({
        name: 'test.echo',
        tier: 'WRITE',
        roles: 'ANY_MEMBER',
        input: ZodError as never,
        output: ZodError as never,
        describe: { en: '', hi: '', mr: '' },
        handler: () => Promise.resolve({}),
        audit: () => [],
      }),
    ).toThrow(/Duplicate/);
  });
});

describe('runCommand steps', () => {
  it('1. unknown command → E_NOT_FOUND', async () => {
    await expectCode(runCommand('test.nope', {}, ctx()), 'E_NOT_FOUND');
  });

  it('2. invalid input → ZodError (E_VALIDATION at the HTTP edge)', async () => {
    await expect(runCommand('test.echo', { message: '' }, ctx())).rejects.toBeInstanceOf(ZodError);
  });

  it('3. no matching role → E_FORBIDDEN', async () => {
    await expectCode(
      runCommand('test.echo', { message: 'hi' }, ctx({ roles: ['LAB_TECH'] })),
      'E_FORBIDDEN',
    );
  });

  it('3. ORG-scoped command without an org → E_FORBIDDEN', async () => {
    const noOrg = { ...ctx(), orgId: null, roles: [], isSandbox: false } as unknown as UserCtx;
    await expectCode(runCommand('test.draft', { note: 'x' }, noOrg), 'E_FORBIDDEN');
  });

  it('4. RESERVED via Copilot → E_RESERVED_HUMAN_ONLY (R11); via UI it runs', async () => {
    const qa = ctx({ roles: ['QA_MANAGER'] });
    await expectCode(
      runCommand(
        'test.reserved',
        {},
        { ...qa, via: 'COPILOT', copilot: { taskId: uuidv7(), stepId: uuidv7() } },
      ),
      'E_RESERVED_HUMAN_ONLY',
    );
    const ok = await runCommand('test.reserved', {}, qa);
    expect(ok.ok).toBe(true);
  });

  it('4. WRITE via Copilot without a token → E_CONFIRMATION_REQUIRED; with one → E_CONFIRMATION_INVALID until P75 (R14)', async () => {
    const copilot = { taskId: uuidv7(), stepId: uuidv7() };
    await expectCode(
      runCommand('test.echo', { message: 'hi' }, ctx({ via: 'COPILOT', copilot })),
      'E_CONFIRMATION_REQUIRED',
    );
    await expectCode(
      runCommand(
        'test.echo',
        { message: 'hi' },
        ctx({ via: 'COPILOT', copilot: { ...copilot, confirmToken: 'forged' } }),
      ),
      'E_CONFIRMATION_INVALID',
    );
  });

  it('4. DRAFT via Copilot runs without confirmation, and records copilot_task_id', async () => {
    const taskId = uuidv7();
    const res = await runCommand(
      'test.draft',
      { note: 'x' },
      ctx({ via: 'COPILOT', copilot: { taskId, stepId: uuidv7() } }),
    );
    const row = await prisma.auditEvent.findFirstOrThrow({
      where: { id: BigInt(res.receipt.auditIds[0] ?? '0') },
    });
    expect(row).toMatchObject({ via: 'COPILOT', copilotTaskId: taskId });
  });

  it('5. same key + same body → the stored response, no second execution (R8)', async () => {
    const key = uuidv7();
    const before = await auditCount('test.echo');
    const first = await runCommand('test.echo', { message: 'once', entities: 2 }, ctx(), {
      idempotencyKey: key,
    });
    const second = await runCommand('test.echo', { message: 'once', entities: 2 }, ctx(), {
      idempotencyKey: key,
    });

    expect(second).toEqual(first);
    expect(await auditCount('test.echo')).toBe(before + 2);
  });

  it('5. same key + different body → E_IDEMPOTENCY_MISMATCH (R8)', async () => {
    const key = uuidv7();
    await runCommand('test.echo', { message: 'a' }, ctx(), { idempotencyKey: key });
    await expectCode(
      runCommand('test.echo', { message: 'b' }, ctx(), { idempotencyKey: key }),
      'E_IDEMPOTENCY_MISMATCH',
    );
  });

  it('5. two concurrent requests with one key → one execution, the same response', async () => {
    const key = uuidv7();
    const before = await auditCount('test.echo');
    const [a, b] = await Promise.all([
      runCommand('test.echo', { message: 'race' }, ctx(), { idempotencyKey: key }),
      runCommand('test.echo', { message: 'race' }, ctx(), { idempotencyKey: key }),
    ]);
    expect(b).toEqual(a);
    expect(await auditCount('test.echo')).toBe(before + 1);
  });

  it('8. writes exactly one audit_event per entity, with request id and actor (R7)', async () => {
    const c = ctx();
    const res = await runCommand('test.echo', { message: 'three', entities: 3 }, c);
    expect(res.receipt.auditIds).toHaveLength(3);
    expect(res.receipt.command).toBe('test.echo');

    const rows = await prisma.auditEvent.findMany({
      where: { id: { in: res.receipt.auditIds.map((id) => BigInt(id)) } },
    });
    expect(rows).toHaveLength(3);
    for (const row of rows) {
      expect(row).toMatchObject({
        orgId,
        actorUserId: userId,
        via: 'UI',
        requestId: c.requestId,
        copilotTaskId: null,
      });
    }
  });

  it('rolls back everything when the handler throws: no audit row, no counter bump', async () => {
    const counterBefore = await prisma.codeCounter.findMany({ where: { prefix: 'TST' } });
    const before = await auditCount('test.echo');
    await expect(runCommand('test.echo', { message: 'boom', fail: true }, ctx())).rejects.toThrow(
      /on purpose/,
    );
    expect(await auditCount('test.echo')).toBe(before);
    expect(await prisma.codeCounter.findMany({ where: { prefix: 'TST' } })).toEqual(counterBefore);
  });

  it('refuses a non-READ command that audits nothing, and rolls back (R7)', async () => {
    await expectCode(runCommand('test.noAudit', {}, ctx()), 'E_INTERNAL');
    expect(await prisma.codeCounter.count({ where: { prefix: 'NOA' } })).toBe(0);
  });

  it('runs USER-scoped commands without an org; the audit row has no org', async () => {
    const userCtx: UserCtx = {
      requestId: uuidv7(),
      user: { id: userId, name: 'Runner', locale: 'en' },
      orgId: null,
      roles: [],
      isSandbox: false,
      via: 'UI',
    };
    const res = await runCommand('test.userScoped', {}, userCtx);
    const row = await prisma.auditEvent.findFirstOrThrow({
      where: { id: BigInt(res.receipt.auditIds[0] ?? '0') },
    });
    expect(row.orgId).toBeNull();
  });
});

describe('runQuery', () => {
  it('validates, checks roles and returns { ok, data }', async () => {
    expect(await runQuery('test.ping', { n: '21' }, ctx())).toEqual({
      ok: true,
      data: { pong: 42, orgId },
    });
    await expectCode(runQuery('test.ping', {}, ctx({ roles: ['LAB_TECH'] })), 'E_FORBIDDEN');
    await expectCode(runQuery('test.nope', {}, ctx()), 'E_NOT_FOUND');
  });
});
