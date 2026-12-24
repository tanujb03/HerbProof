import { describe, expect, it } from 'vitest';

import { stampFor } from './stamp';

import type { DossierDTO } from '@herbproof/shared';

const d = (
  status: 'OPEN' | 'DECIDED',
  kind: DossierDTO['kind'],
  kinds: ('ACCEPT' | 'QUARANTINE' | 'REJECT')[],
  lotStatus = 'DEPLETED',
) =>
  ({
    kind,
    lot: { status: lotStatus },
    review: { status, allocations: kinds.map((k) => ({ kind: k })) },
  }) as unknown as DossierDTO;

describe('MI-33 stamp for a QA review', () => {
  it('none while open', () => {
    expect(stampFor(d('OPEN', 'DISPOSITION', []))).toBeNull();
  });
  it('dispositions: all accepted → RELEASED, all rejected → REJECTED, mixed → DECIDED', () => {
    expect(stampFor(d('DECIDED', 'DISPOSITION', ['ACCEPT']))).toBe('RELEASED');
    expect(stampFor(d('DECIDED', 'DISPOSITION', ['REJECT']))).toBe('REJECTED');
    expect(stampFor(d('DECIDED', 'DISPOSITION', ['QUARANTINE', 'REJECT']))).toBe('DECIDED');
    expect(stampFor(d('DECIDED', 'DISPOSITION', ['QUARANTINE']))).toBe('DECIDED');
  });
  it('quarantine reviews follow the lot: REJECTED or RELEASED', () => {
    expect(stampFor(d('DECIDED', 'QUARANTINE', [], 'REJECTED'))).toBe('REJECTED');
    expect(stampFor(d('DECIDED', 'QUARANTINE', [], 'ACTIVE'))).toBe('RELEASED');
  });
});
