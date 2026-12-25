// audit.list (screen 27): ORG_ADMIN only, the active org's events only (R12), filters, cursor.
import { describe, expect, it } from 'vitest';

import '../src/modules/index.js';
import { runCommand, runQuery } from '../src/core/command/runner.js';
import { prisma } from '../src/db/prisma.js';

import { codeOf, colleague, ctxOf, lot, material, newOrg } from './helpers/world.js';

import type { AuditEventDTO } from '@herbproof/shared';

type Page = { items: AuditEventDTO[]; nextCursor: string | null };
const list = async (a: Parameters<typeof ctxOf>[0], input: Record<string, unknown> = {}) =>
  (await runQuery('audit.list', input, ctxOf(a, ['ORG_ADMIN']))).data as Page;

describe('audit.list', () => {
  it('lists the active org’s events newest first, never another org’s; admins only', async () => {
    const a = await newOrg('Audited');
    const b = await newOrg('Other');
    const m = await material();
    const l = await lot(a, m, 5_000n);
    await runCommand('operation.split', { lotId: l.id, outputsKg: ['1'] }, ctxOf(a));
    const lb = await lot(b, m, 5_000n);
    await runCommand('operation.split', { lotId: lb.id, outputsKg: ['1'] }, ctxOf(b));

    const page = await list(a);
    expect(page.items.length).toBeGreaterThan(0);
    expect(page.items.every((e) => e.command === 'operation.split')).toBe(true);
    expect(page.items.some((e) => e.entityId === lb.id)).toBe(false);
    const times = page.items.map((e) => e.at);
    expect([...times].sort().reverse()).toEqual(times);
    expect(page.items[0]?.actor?.id).toBe(a.userId);
    expect(page.items[0]?.via).toBe('UI');

    const qa = await colleague(a, ['QA_MANAGER']);
    expect(await codeOf(runQuery('audit.list', {}, ctxOf(qa, ['QA_MANAGER'])))).toBe('E_FORBIDDEN');
  });

  it('filters by command, via, actor and IST dates, and pages with a cursor', async () => {
    const a = await newOrg('Filtered');
    const other = await colleague(a);
    const m = await material();
    for (let i = 0; i < 3; i++) {
      const l = await lot(a, m, 5_000n);
      await runCommand('operation.split', { lotId: l.id, outputsKg: ['1'] }, ctxOf(i ? a : other));
    }
    expect((await list(a, { command: 'operation.split' })).items.length).toBeGreaterThan(3);
    expect((await list(a, { command: 'lot.submit' })).items).toEqual([]);
    expect((await list(a, { via: 'COPILOT' })).items).toEqual([]);
    const byOther = await list(a, { actorId: other.userId });
    expect(byOther.items.length).toBeGreaterThan(0);
    expect(byOther.items.every((e) => e.actor?.id === other.userId)).toBe(true);
    expect((await list(a, { to: '2020-01-01' })).items).toEqual([]);
    const today = new Date(Date.now() + 330 * 60_000).toISOString().slice(0, 10);
    expect((await list(a, { from: today, to: today })).items.length).toBeGreaterThan(0);

    const first = await list(a, { limit: 2 });
    expect(first.items).toHaveLength(2);
    expect(first.nextCursor).not.toBeNull();
    const second = await list(a, { limit: 2, cursor: first.nextCursor });
    const ids = [...first.items, ...second.items].map((e) => e.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(await codeOf(runQuery('audit.list', { cursor: 'nope' }, ctxOf(a, ['ORG_ADMIN'])))).toBe(
      'E_VALIDATION',
    );
  });

  it('pages through events that share one microsecond timestamp without skipping any', async () => {
    const a = await newOrg('Micro');
    const m = await material();
    const l = await lot(a, m, 1_000n);
    // Older rows (and rows written outside the runner) keep microseconds; three in one transaction.
    await prisma.$executeRaw`
      INSERT INTO audit_event (org_id, actor_user_id, command, entity_type, entity_id, via, created_at)
      SELECT ${a.orgId}::uuid, ${a.userId}::uuid, 'lot.submit', 'LOT', ${l.id}::uuid, 'UI',
             '2026-12-01 10:00:00.123456+00'::timestamptz
      FROM generate_series(1, 3)`;
    const seen: string[] = [];
    let cursor: string | null | undefined;
    do {
      const page = await list(a, { command: 'lot.submit', limit: 1, ...(cursor && { cursor }) });
      seen.push(...page.items.map((e) => e.id));
      cursor = page.nextCursor;
    } while (cursor);
    expect(seen).toHaveLength(3);
    expect(new Set(seen).size).toBe(3);
  });

  it('hides sandbox housekeeping by default; includeSandbox (or naming the command) shows it', async () => {
    const a = await newOrg('Sandboxy');
    const m = await material();
    const l = await lot(a, m, 1_000n);
    await runCommand('operation.split', { lotId: l.id, outputsKg: ['0.5'] }, ctxOf(a));
    await prisma.$executeRaw`
      INSERT INTO audit_event (org_id, actor_user_id, command, entity_type, entity_id, via)
      VALUES (${a.orgId}::uuid, ${a.userId}::uuid, 'sandbox.switchUser', 'USER', ${a.userId}::uuid, 'UI'),
             (${a.orgId}::uuid, ${a.userId}::uuid, 'sandbox.storyCheckpoint', 'LOT', ${l.id}::uuid, 'SYSTEM')`;
    const commands = (p: Page) => p.items.map((e) => e.command);
    const hidden = await list(a);
    expect(commands(hidden).some((c) => c.startsWith('sandbox.'))).toBe(false);
    expect(commands(hidden).length).toBeGreaterThan(0);
    // GET sends the flag as a string.
    for (const includeSandbox of [true, 'true']) {
      const shown = await list(a, { includeSandbox });
      expect(commands(shown)).toEqual(
        expect.arrayContaining(['sandbox.switchUser', 'sandbox.storyCheckpoint']),
      );
    }
    expect(
      commands(await list(a, { includeSandbox: 'false' })).some((c) => c.startsWith('sandbox.')),
    ).toBe(false);
    expect(commands(await list(a, { command: 'sandbox.switchUser' }))).toEqual([
      'sandbox.switchUser',
    ]);
  });
});
