import { describe, expect, it } from 'vitest';

import { csvCell, toCsv } from '@/lib/csv';

import {
  DEFAULT_FILTERS,
  hasActiveFilters,
  parseFilters,
  serializeFilters,
  toListInput,
} from './filters';

const M = '019b0000-0000-7000-8000-000000000001';

describe('lot filters ⇄ URL', () => {
  it('round-trips and drops unknown values', () => {
    const f = parseFilters(
      new URLSearchParams(
        `q=ash&status=ACTIVE,BOGUS,QUARANTINED&material=${M}&site=nope&alert=RECALLED&sort=qty&dir=asc`,
      ),
    );
    expect(f).toEqual({
      q: 'ash',
      status: ['ACTIVE', 'QUARANTINED'],
      materialId: M,
      siteId: null,
      alert: 'RECALLED',
      sort: 'qty',
      dir: 'asc',
    });
    expect(parseFilters(new URLSearchParams(serializeFilters(f)))).toEqual(f);
  });

  it('keeps defaults out of the URL and the API input', () => {
    expect(serializeFilters(DEFAULT_FILTERS)).toBe('');
    expect(hasActiveFilters(DEFAULT_FILTERS)).toBe(false);
    // No status = the default "not depleted".
    expect(toListInput(DEFAULT_FILTERS)).toEqual({ limit: 50 });
  });
});

describe('csv', () => {
  it('quotes and defuses formulas', () => {
    expect(csvCell('a,b')).toBe('"a,b"');
    expect(csvCell('say "hi"')).toBe('"say ""hi"""');
    expect(csvCell('=HYPERLINK("x")')).toBe(`"'=HYPERLINK(""x"")"`);
    expect(csvCell(null)).toBe('');
    expect(toCsv(['a', 'b'], [[1, 'x']])).toBe('a,b\r\n1,x\r\n');
  });
});
