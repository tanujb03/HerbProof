import { describe, expect, it } from 'vitest';

import {
  canCreate,
  emptyDraft,
  fromLot,
  requirements,
  toCreateInput,
  toUpdateInput,
} from './draft';

const M = '019b0000-0000-7000-8000-000000000001';
const S = '019b0000-0000-7000-8000-000000000002';

describe('lot draft payloads', () => {
  it('creates only once material, form and a positive quantity exist', () => {
    const v = emptyDraft('2026-12-23');
    expect(canCreate(v)).toBe(false);
    expect(canCreate({ ...v, materialId: M, form: 'DRIED_WHOLE', qtyKg: '0' })).toBe(false);
    expect(canCreate({ ...v, materialId: M, form: 'DRIED_WHOLE', qtyKg: '120.5' })).toBe(true);
    expect(canCreate({ ...v, materialId: M, form: 'DRIED_WHOLE', qtyKg: '1.2345' })).toBe(false); // > 3 dp
  });

  it('maps values to createDraft without empty optionals', () => {
    const v = {
      ...emptyDraft('2026-12-23'),
      materialId: M,
      form: 'POWDER' as const,
      qtyKg: ' 120 ',
      collectors: 'Asha, , Ravi ',
    };
    expect(toCreateInput(v)).toEqual({
      materialId: M,
      form: 'POWDER',
      qtyKg: '120',
      harvestDate: '2026-12-23',
      collectorNames: ['Asha', 'Ravi'],
    });
  });

  it('sends cleared fields as null on update', () => {
    const v = {
      ...emptyDraft(''),
      materialId: M,
      form: 'CUT' as const,
      qtyKg: '5',
      packageCount: 'x',
    };
    expect(toUpdateInput(v, 'L', 3)).toEqual({
      lotId: 'L',
      expectedRowVersion: 3,
      materialId: M,
      form: 'CUT',
      qtyKg: '5',
      packageCount: null,
      packageType: null,
      siteId: null,
      harvestDate: null,
      collectorNames: [],
      notes: null,
    });
  });

  it('round-trips a stored draft and reports requirements', () => {
    const v = fromLot({
      material: { id: M },
      form: 'FRESH',
      qtyKg: '120.500',
      packageCount: 4,
      packageType: 'SACK',
      site: { id: S },
      harvestDate: '2026-12-20',
      collectorNames: ['Asha'],
      notes: null,
    });
    expect(v.qtyKg).toBe('120.5');
    expect(requirements(v)).toEqual({ material: true, quantity: true, site: true, date: true });
    expect(requirements({ ...v, siteId: null }).site).toBe(false);
  });

  it('never sends values the schema refuses', () => {
    const base = { ...emptyDraft('2026-12-23'), materialId: M, form: 'CUT' as const, qtyKg: '5' };
    const tooMany = toCreateInput({ ...base, packageCount: '250000' });
    expect(tooMany).not.toHaveProperty('packageCount');
    const longName = 'x'.repeat(120);
    expect(toCreateInput({ ...base, collectors: longName }).collectorNames[0]).toHaveLength(80);
    expect(toCreateInput({ ...base, harvestDate: '2999-01-01' })).not.toHaveProperty('harvestDate');
    expect(toUpdateInput({ ...base, harvestDate: '2999-01-01' }, 'L', 2)).not.toHaveProperty(
      'harvestDate',
    );
    expect(toUpdateInput({ ...base, harvestDate: '' }, 'L', 2)).toMatchObject({
      harvestDate: null,
    });
  });
});
