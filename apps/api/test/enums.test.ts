import { describe, expect, it } from 'vitest';

import * as shared from '@herbproof/shared';

import * as prismaEnums from '../src/generated/prisma/enums.js';

// packages/shared mirrors the Prisma enums for client code; they must never drift (SDD §8).
describe('shared enums mirror the Prisma schema', () => {
  const names = Object.keys(prismaEnums);

  it('covers every Prisma enum', () => {
    expect(names.length).toBeGreaterThan(0);
    for (const name of names) {
      expect(shared, `missing enum ${name} in @herbproof/shared`).toHaveProperty(name);
    }
  });

  it.each(names)('%s has the same values', (name) => {
    const fromPrisma = Object.values(prismaEnums[name as keyof typeof prismaEnums]).sort();
    const fromShared = Object.values(shared[name as keyof typeof shared] as object).sort();
    expect(fromShared).toEqual(fromPrisma);
  });
});
