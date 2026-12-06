import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { describe, expect, it } from 'vitest';

import { prisma } from '../../db/prisma.js';
import { withTx } from '../../db/tx.js';

import { allocateCodes, currentYear, formatCode, nextCode } from './codeGenerator.js';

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

describe('allocateCodes (ADR-0011)', () => {
  it('reserves a contiguous range per prefix outside any transaction; each session hands them out once', async () => {
    const now = new Date('2026-07-01T00:00:00Z');
    const book = await allocateCodes(prisma, { ALA: 2, ALB: 1, ALC: 0 }, now);
    const s = book.session();
    expect([s.take('ALA'), s.take('ALA'), s.take('ALB')]).toEqual([
      'ALA-2026-000001',
      'ALA-2026-000002',
      'ALB-2026-000001',
    ]);
    expect(() => s.take('ALA')).toThrow(/No ALA code reserved/);
    expect(() => s.take('ALC')).toThrow(/No ALC code reserved/);
    // A retried transaction attempt starts a fresh session over the same reserved codes.
    expect(book.session().take('ALA')).toBe('ALA-2026-000001');
    // The next command continues after the reserved range.
    const next = await allocateCodes(prisma, { ALA: 1 }, now);
    expect(next.session().take('ALA')).toBe('ALA-2026-000003');
  });

  it('is unique under concurrency and scoped to the year in India', async () => {
    const books = await Promise.all(
      Array.from({ length: 20 }, () => allocateCodes(prisma, { ALD: 3 })),
    );
    const codes = books.flatMap((b) => {
      const s = b.session();
      return [s.take('ALD'), s.take('ALD'), s.take('ALD')];
    });
    expect(new Set(codes).size).toBe(60);
    const ny = await allocateCodes(prisma, { ALD: 1 }, new Date('2026-12-31T19:00:00Z'));
    expect(ny.session().take('ALD')).toBe('ALD-2027-000001');
  });

  it('a command that fails after allocation leaves a gap, never a duplicate', async () => {
    const now = new Date('2026-08-01T00:00:00Z');
    await allocateCodes(prisma, { ALE: 1 }, now); // used by a command that then rolled back
    expect((await allocateCodes(prisma, { ALE: 1 }, now)).session().take('ALE')).toBe(
      'ALE-2026-000002',
    );
  });

  it('no command module allocates codes inside its transaction', () => {
    const dir = fileURLToPath(new URL('../../modules', import.meta.url));
    const offenders = readdirSync(dir, { recursive: true, encoding: 'utf8' })
      .filter((f) => f.endsWith('.ts'))
      .filter((f) => readFileSync(join(dir, f), 'utf8').includes('nextCode('));
    expect(offenders).toEqual([]);
  });
});
