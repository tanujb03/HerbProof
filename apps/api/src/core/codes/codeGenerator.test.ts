import { describe, expect, it } from 'vitest';

import { withTx } from '../../db/tx.js';

import { currentYear, formatCode, nextCode } from './codeGenerator.js';

describe('codeGenerator', () => {
  it('formats LOT-2026-000123', () => {
    expect(formatCode('LOT', 2026, 123)).toBe('LOT-2026-000123');
    expect(formatCode('LOT', 2026, 1_234_567)).toBe('LOT-2026-1234567');
  });

  it('uses the year in Asia/Kolkata', () => {
    // 31 Dec 2026 19:00 UTC is 1 Jan 2027 00:30 in India.
    expect(currentYear(new Date('2026-12-31T19:00:00Z'))).toBe(2027);
    expect(currentYear(new Date('2026-12-31T18:00:00Z'))).toBe(2026);
  });

  it('increments per prefix and year', async () => {
    const now = new Date('2026-06-01T00:00:00Z');
    const a = await withTx((tx) => nextCode(tx, 'GEN', now));
    const b = await withTx((tx) => nextCode(tx, 'GEN', now));
    const other = await withTx((tx) => nextCode(tx, 'OTH', now));
    expect([a, b, other]).toEqual(['GEN-2026-000001', 'GEN-2026-000002', 'OTH-2026-000001']);
  });

  it('hands out distinct codes to concurrent transactions', async () => {
    const codes = await Promise.all(
      Array.from({ length: 10 }, () => withTx((tx) => nextCode(tx, 'CON'))),
    );
    expect(new Set(codes).size).toBe(10);
  });

  it('rejects a malformed prefix', async () => {
    await expect(withTx((tx) => nextCode(tx, 'lot'))).rejects.toThrow(/Invalid code prefix/);
  });
});
