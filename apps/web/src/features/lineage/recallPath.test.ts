import { describe, expect, it } from 'vitest';

import { impactCsv, recallPath } from './recallPath';

const e = (parentLotId: string, childLotId: string) => ({ parentLotId, childLotId, qtyKg: null });

describe('recall path', () => {
  // COL-A, COL-B → AGG → PWD → {A (focus), B (sister)}; A → A-R; X is unrelated.
  const edges = [
    e('colA', 'agg'),
    e('colB', 'agg'),
    e('agg', 'pwd'),
    e('pwd', 'A'),
    e('pwd', 'B'),
    e('A', 'AR'),
    e('X', 'Y'),
  ];
  const impacted = new Set(['colA', 'colB', 'agg', 'pwd', 'B', 'AR']);

  it('goes up from the focus first, then down to the sister lots and descendants', () => {
    expect(recallPath('A', edges, impacted)).toEqual([
      'pwd->A',
      'agg->pwd',
      'colA->agg',
      'colB->agg',
      'A->AR', // nearest first: the focus's own child, then the sister
      'pwd->B',
    ]);
  });

  it('leaves edges outside the impacted set alone, each edge once', () => {
    const path = recallPath('A', edges, new Set(['pwd']));
    expect(path).toEqual(['pwd->A']);
    expect(new Set(recallPath('A', edges, impacted)).size).toBe(6);
  });
});

describe('impact CSV', () => {
  it('quotes commas, quotes and newlines; CRLF rows', () => {
    expect(impactCsv(['Lot', 'Holder'], [['PWD-01B', 'Manufacturer "Y", Pune']])).toBe(
      'Lot,Holder\r\nPWD-01B,"Manufacturer ""Y"", Pune"\r\n',
    );
  });
  it('neutralises cells a spreadsheet would run as formulas', () => {
    expect(impactCsv(['Holder'], [['=HYPERLINK("x")'], ['@SUM(A1)'], ['+1'], ['-2']])).toBe(
      'Holder\r\n"\'=HYPERLINK(""x"")"\r\n\'@SUM(A1)\r\n\'+1\r\n\'-2\r\n',
    );
  });
});
