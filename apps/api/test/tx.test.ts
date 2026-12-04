import { describe, expect, it } from 'vitest';

import { prisma } from '../src/db/prisma.js';
import { isRetryableTxError, withTx } from '../src/db/tx.js';

describe('isRetryableTxError', () => {
  it.each([
    [{ code: 'P2034' }],
    [{ code: '40001' }],
    [{ code: '40P01' }],
    [{ name: 'X', cause: { originalCode: '40001' } }],
    [{ meta: { driverAdapterError: { cause: { originalCode: '40P01' } } } }],
  ])('retries %j', (err) => {
    expect(isRetryableTxError(err)).toBe(true);
  });

  it.each([[{ code: '23505' }], [new Error('boom')], [null], ['40001']])(
    'does not retry %j',
    (err) => {
      expect(isRetryableTxError(err)).toBe(false);
    },
  );
});

describe('withTx', () => {
  it('commits on success and rolls back on failure', async () => {
    await withTx((tx) => tx.codeCounter.create({ data: { prefix: 'OK', year: 2026, value: 1 } }));
    await expect(
      withTx(async (tx) => {
        await tx.codeCounter.create({ data: { prefix: 'RB', year: 2026, value: 1 } });
        throw new Error('abort');
      }),
    ).rejects.toThrow('abort');

    expect(await prisma.codeCounter.count({ where: { prefix: 'OK' } })).toBe(1);
    expect(await prisma.codeCounter.count({ where: { prefix: 'RB' } })).toBe(0);
  });

  it('retries a real serialization failure (40001) until both writers succeed', async () => {
    await prisma.codeCounter.create({ data: { prefix: 'SER', year: 2026, value: 0 } });
    const where = { prefix_year: { prefix: 'SER', year: 2026 } };
    let attempts = 0;

    // Both transactions read, wait for each other, then write: under SERIALIZABLE one must fail.
    let arrived = 0;
    let release!: () => void;
    const bothRead = new Promise<void>((resolve) => (release = resolve));

    const increment = () =>
      withTx(
        async (tx) => {
          attempts++;
          const row = await tx.codeCounter.findUniqueOrThrow({ where });
          if (++arrived === 2) release();
          await Promise.race([bothRead, new Promise((r) => setTimeout(r, 300))]);
          await tx.codeCounter.update({ where, data: { value: row.value + 1 } });
        },
        { isolationLevel: 'Serializable' },
      );

    await Promise.all([increment(), increment()]);

    expect((await prisma.codeCounter.findUniqueOrThrow({ where })).value).toBe(2);
    expect(attempts).toBeGreaterThan(2); // at least one retry happened
  });
});
