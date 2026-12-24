// The command clock (chapter 09c): every command writes at ONE instant — DB defaults, app-side
// times, uuidv7 ids, audit rows and the receipt agree. Real orgs always get the server time; only
// the sandbox seed may replay a command at a past instant.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { describe, expect, it } from 'vitest';

import '../src/modules/index.js';
import { newId, now } from '../src/core/clock.js';
import { runCommand } from '../src/core/command/runner.js';
import { prisma } from '../src/db/prisma.js';
import { timeline } from '../src/modules/sandbox/seed/timeline.js';

import { codeOf, ctxOf, lot, material, newOrg } from './helpers/world.js';

import type { Ctx } from '../src/core/command/types.js';

/** The timestamp a uuidv7 carries. */
const idTime = (id: string) => new Date(parseInt(id.replace(/-/g, '').slice(0, 12), 16));
const near = (t: Date, ref = Date.now(), ms = 30_000) => Math.abs(t.getTime() - ref) < ms;

async function splitIn(sandbox: boolean, via: Ctx['via'], at?: Date) {
  const org = await newOrg(sandbox ? 'Sandboxed' : 'Real');
  if (sandbox)
    await prisma.organization.update({ where: { id: org.orgId }, data: { isSandbox: true } });
  const m = await material();
  const l = await lot(org, m, 5_000n);
  const ctx: Ctx = { ...ctxOf(org, undefined, via), isSandbox: sandbox };
  return {
    l,
    run: () =>
      runCommand('operation.split', { lotId: l.id, outputsKg: ['2'] }, ctx, at ? { at } : {}),
  };
}

describe('real organisations always get the server time', () => {
  it('a command without a replay time stamps rows, ids, audit and receipt with now', async () => {
    const { run } = await splitIn(false, 'UI');
    const res = (await run()) as {
      data: { operation: { id: string }; outputs: { lotId: string }[] };
      receipt: { at: string; auditIds: string[] };
    };
    const op = await prisma.operation.findUniqueOrThrow({ where: { id: res.data.operation.id } });
    const child = await prisma.lot.findUniqueOrThrow({
      where: { id: res.data.outputs[0]?.lotId ?? '' },
    });
    const audits = await prisma.auditEvent.findMany({
      where: { id: { in: res.receipt.auditIds.map(BigInt) } },
    });
    for (const t of [
      op.performedAt,
      child.createdAt,
      child.updatedAt,
      idTime(op.id),
      idTime(child.id),
      new Date(res.receipt.at),
      ...audits.map((a) => a.createdAt),
    ])
      expect(near(t)).toBe(true);
    // One instant for the whole command, from the API server's clock (a drifting DB clock can't
    // split app-side and default times apart).
    const at = new Date(res.receipt.at).toISOString();
    for (const t of [
      op.performedAt,
      child.createdAt,
      child.submittedAt,
      ...audits.map((a) => a.createdAt),
    ])
      expect(t?.toISOString()).toBe(at);
  });

  it('refuses a replay time outside the sandbox seed', async () => {
    const past = new Date(Date.now() - 5 * 86_400_000);
    // A real org, from the UI and even as SYSTEM.
    expect(await codeOf((await splitIn(false, 'UI', past)).run())).toBe('E_FORBIDDEN');
    expect(await codeOf((await splitIn(false, 'SYSTEM', past)).run())).toBe('E_FORBIDDEN');
    // A sandbox visitor (UI or Copilot) can't set it either.
    expect(await codeOf((await splitIn(true, 'UI', past)).run())).toBe('E_FORBIDDEN');
    expect(await codeOf((await splitIn(true, 'COPILOT', past)).run())).toBe('E_FORBIDDEN');
    // Nothing was written by the refused calls.
    expect(
      await prisma.auditEvent.count({
        where: { createdAt: { lt: new Date(Date.now() - 86_400_000) } },
      }),
    ).toBe(0);
  });

  it('refuses a replay time in the future, even for the seed', async () => {
    const future = new Date(Date.now() + 60 * 60_000);
    expect(await codeOf((await splitIn(true, 'SYSTEM', future)).run())).toBe('E_VALIDATION');
  });

  it('outside a command, now() and newId() are the server time and app_now() = now()', async () => {
    expect(near(now(), Date.now(), 1_000)).toBe(true);
    expect(near(idTime(newId()), Date.now(), 1_000)).toBe(true);
    const [row] = await prisma.$queryRaw<
      { app: Date; db: Date }[]
    >`SELECT app_now() AS app, now() AS db`;
    expect(row?.app.getTime()).toBe(row?.db.getTime());
  });
});

describe('the sandbox seed replays at a past instant', () => {
  it('every write time agrees with the instant; the setting does not outlive the transaction', async () => {
    const at = new Date(Date.now() - 9 * 86_400_000);
    at.setUTCMilliseconds(0);
    const { run } = await splitIn(true, 'SYSTEM', at);
    const res = (await run()) as {
      data: { operation: { id: string }; outputs: { lotId: string }[] };
      receipt: { at: string; auditIds: string[] };
    };
    const op = await prisma.operation.findUniqueOrThrow({ where: { id: res.data.operation.id } });
    const children = await prisma.lot.findMany({
      where: { id: { in: res.data.outputs.map((o) => o.lotId) } },
    });
    const audits = await prisma.auditEvent.findMany({
      where: { id: { in: res.receipt.auditIds.map(BigInt) } },
    });
    expect(audits.length).toBeGreaterThan(0);
    const times = [
      op.performedAt,
      idTime(op.id),
      new Date(res.receipt.at),
      ...children.flatMap((c) => [c.createdAt, c.updatedAt, c.submittedAt, idTime(c.id)]),
      ...audits.map((a) => a.createdAt),
    ];
    for (const t of times) expect(t?.toISOString()).toBe(at.toISOString());

    // The next transactions on the pool (any connection) are back on the server clock.
    for (let i = 0; i < 6; i++) {
      const [row] = await prisma.$transaction(
        (tx) => tx.$queryRaw<{ app: Date; db: Date }[]>`SELECT app_now() AS app, now() AS db`,
      );
      expect(row?.app.getTime()).toBe(row?.db.getTime());
    }
    expect(near(now(), Date.now(), 1_000)).toBe(true);
  });
});

describe('guards', () => {
  it('only the command runner pins the clock', () => {
    const src = fileURLToPath(new URL('../src', import.meta.url));
    const walk = (dir: string): string[] =>
      readdirSync(dir).flatMap((f) => {
        const p = join(dir, f);
        if (f === 'generated') return [];
        return statSync(p).isDirectory() ? walk(p) : p.endsWith('.ts') ? [p] : [];
      });
    const users = walk(src)
      .filter((p) => !p.endsWith('.test.ts') && !p.endsWith(join('core', 'clock.ts')))
      .filter((p) => readFileSync(p, 'utf8').includes('runPinnedAt'))
      .map((p) => p.slice(src.length + 1).replace(/\\/g, '/'));
    expect(users).toEqual(['core/command/runner.ts']);
  });

  it('only the runner and the world seed set herbproof.now', () => {
    const src = fileURLToPath(new URL('../src', import.meta.url));
    const walk = (dir: string): string[] =>
      readdirSync(dir).flatMap((f) => {
        const p = join(dir, f);
        if (f === 'generated') return [];
        return statSync(p).isDirectory() ? walk(p) : p.endsWith('.ts') ? [p] : [];
      });
    const users = walk(src)
      .filter((p) => !p.endsWith('.test.ts'))
      .filter((p) => readFileSync(p, 'utf8').includes("set_config('herbproof.now'"))
      .map((p) => p.slice(src.length + 1).replace(/\\/g, '/'))
      .sort();
    expect(users).toEqual(['core/command/runner.ts', 'modules/sandbox/seed/world.ts']);
  });
});

describe('timeline', () => {
  const anchor = new Date('2026-12-24T13:00:00+05:30');
  const T = timeline(anchor);
  it('counts days back from the reset day in India time, in office hours', () => {
    expect(T.at(1, 9).toISOString()).toBe('2026-12-23T03:30:00.000Z');
    expect(T.at(28, 17, 45).toISOString()).toBe('2026-11-26T12:15:00.000Z');
    expect(T.day(1)).toBe('2026-12-23');
    // Just after midnight IST it is already the next day.
    expect(timeline(new Date('2026-12-24T19:00:00Z')).day(1)).toBe('2026-12-24');
  });
  it('never reaches today or the future, nor outside office hours', () => {
    expect(() => T.at(0, 9)).toThrow();
    expect(() => T.at(1, 23)).toThrow();
    expect(() => T.at(40, 9)).toThrow();
  });
});
