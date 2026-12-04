import { v7 as uuidv7 } from 'uuid';
import { describe, expect, it } from 'vitest';

import { prisma } from '../../db/prisma.js';

import { requestHash, sweepExpired } from './idempotency.js';

describe('idempotency', () => {
  it('hashes the same input the same way regardless of key order', () => {
    expect(requestHash('x.y', { a: 1, b: { c: 2, d: 3n } })).toBe(
      requestHash('x.y', { b: { d: 3n, c: 2 }, a: 1 }),
    );
    expect(requestHash('x.y', { a: 1 })).not.toBe(requestHash('x.z', { a: 1 }));
  });

  it('sweeps keys older than 7 days and keeps newer ones', async () => {
    const userId = uuidv7();
    await prisma.user.create({
      data: { id: userId, name: 'Sweep', email: `sweep-${userId}@test.local` },
    });
    const now = new Date('2026-12-10T00:00:00Z');
    await prisma.idempotencyKey.createMany({
      data: [
        {
          userId,
          key: 'old',
          command: 'c',
          requestHash: 'h',
          response: {},
          createdAt: new Date('2026-12-02T00:00:00Z'),
        },
        {
          userId,
          key: 'new',
          command: 'c',
          requestHash: 'h',
          response: {},
          createdAt: new Date('2026-12-05T00:00:00Z'),
        },
      ],
    });
    expect(await sweepExpired(now)).toBe(1);
    const left = await prisma.idempotencyKey.findMany({ where: { userId } });
    expect(left.map((r) => r.key)).toEqual(['new']);
  });
});
