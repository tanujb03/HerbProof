import { describe, expect, it } from 'vitest';

import { Prisma } from '../generated/prisma/client.js';

import { decimalToString } from './decimal.js';

describe('decimalToString', () => {
  it('never uses exponent notation and drops trailing zeros', () => {
    expect(new Prisma.Decimal('0.00000001').toString()).toBe('1e-8'); // the trap
    expect(decimalToString(new Prisma.Decimal('0.00000001'))).toBe('0.00000001');
    expect(decimalToString(new Prisma.Decimal('10.00000000'))).toBe('10');
    expect(decimalToString(new Prisma.Decimal('-0.50'))).toBe('-0.5');
    expect(decimalToString(new Prisma.Decimal('1234567890123456.12345678'))).toBe(
      '1234567890123456.12345678',
    );
    expect(decimalToString(null)).toBeNull();
  });
});
