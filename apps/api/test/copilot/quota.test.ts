// P74 (SDD §15.10): per-user daily turns (60 real / 25 sandbox), per-IP burst 30/min, global daily
// cap on model calls; E_COPILOT_QUOTA with resetAt = next 00:00 UTC.
import { beforeEach, describe, expect, it } from 'vitest';

import { env } from '../../src/config/env.js';
import {
  countModelCall,
  QUOTA,
  resetAt,
  resetBurst,
  startTurn,
} from '../../src/copilot/llm/quota.js';
import { prisma } from '../../src/db/prisma.js';
import { codeOf, newOrg } from '../helpers/world.js';

beforeEach(() => {
  resetBurst();
});

const at = new Date('2026-12-25T10:00:00Z');

describe('Copilot quota', () => {
  it('resets at the next 00:00 UTC (05:30 IST)', () => {
    expect(resetAt(at).toISOString()).toBe('2026-12-26T00:00:00.000Z');
    expect(resetAt(new Date('2026-12-31T23:59:59Z')).toISOString()).toBe(
      '2027-01-01T00:00:00.000Z',
    );
  });

  it('a sandbox user gets 25 turns a day, a real user 60; the refused turn is not counted', async () => {
    const s = await newOrg('Quota sandbox');
    for (let i = 0; i < QUOTA.sandboxPerDay; i++) {
      resetBurst();
      await startTurn({ id: s.userId, isSandbox: true }, `ip-${String(i)}`, prisma, at);
    }
    const err = await startTurn({ id: s.userId, isSandbox: true }, 'ip-x', prisma, at).catch(
      (e: unknown) => e,
    );
    expect(err).toMatchObject({
      code: 'E_COPILOT_QUOTA',
      details: { scope: 'user', resetAt: '2026-12-26T00:00:00.000Z' },
    });
    const row = await prisma.copilotUsage.findFirst({ where: { userId: s.userId } });
    expect(row?.requests).toBe(25);
    // The next UTC day starts fresh.
    await startTurn(
      { id: s.userId, isSandbox: true },
      'ip-y',
      prisma,
      new Date('2026-12-26T00:00:01Z'),
    );

    const r = await newOrg('Quota real');
    for (let i = 0; i < QUOTA.realPerDay; i++) {
      resetBurst();
      await startTurn({ id: r.userId, isSandbox: false }, `ip-${String(i)}`, prisma, at);
    }
    expect(await codeOf(startTurn({ id: r.userId, isSandbox: false }, 'ip-z', prisma, at))).toBe(
      'E_COPILOT_QUOTA',
    );
  });

  it('one IP gets 30 turns a minute', async () => {
    const u = await newOrg('Burst');
    for (let i = 0; i < QUOTA.ipPerMinute; i++) {
      await startTurn(
        { id: u.userId, isSandbox: false },
        '203.0.113.9',
        prisma,
        new Date(at.getTime() + i),
      );
    }
    const err = await startTurn(
      { id: u.userId, isSandbox: false },
      '203.0.113.9',
      prisma,
      new Date(at.getTime() + 31),
    ).catch((e: unknown) => e);
    expect(err).toMatchObject({ code: 'E_COPILOT_QUOTA', details: { scope: 'burst' } });
    // A minute later it is open again.
    await startTurn(
      { id: u.userId, isSandbox: false },
      '203.0.113.9',
      prisma,
      new Date(at.getTime() + 61_000),
    );
  });

  it('the global cap counts model calls across all users', async () => {
    const u = await newOrg('Global');
    const day = new Date('2026-12-20T08:00:00Z');
    const other = await newOrg('Global other');
    await prisma.copilotUsage.create({
      data: {
        userId: other.userId,
        day: new Date('2026-12-20'),
        llmCalls: env.COPILOT_GLOBAL_DAILY_CAP - 1,
      },
    });
    await countModelCall(u.userId, { in: 10, out: 5 }, prisma, day); // the last allowed call
    const err = await countModelCall(u.userId, {}, prisma, day).catch((e: unknown) => e);
    expect(err).toMatchObject({ code: 'E_COPILOT_QUOTA', details: { scope: 'global' } });
    expect(await codeOf(startTurn({ id: u.userId, isSandbox: false }, 'ip-g', prisma, day))).toBe(
      'E_COPILOT_QUOTA',
    );
    const mine = await prisma.copilotUsage.findFirst({ where: { userId: u.userId } });
    expect(mine).toMatchObject({ llmCalls: 1, tokensIn: 10, tokensOut: 5 });
  });
});
