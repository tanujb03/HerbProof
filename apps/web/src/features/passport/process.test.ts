import { describe, expect, it } from 'vitest';

import { collapseProcess, type ProcessRow } from './process';

const row = (
  kind: ProcessRow['kind'],
  orgName: string | null,
  extra: Partial<ProcessRow> = {},
) => ({ kind, steps: [], count: 1, orgName, at: '2026-12-20T10:00:00.000Z', ...extra });

describe('collapseProcess (screen 29)', () => {
  it('collapses consecutive identical steps into one line with a count', () => {
    const lines = collapseProcess([
      row('COLLECTED', 'Aggregator', { count: 2 }),
      row('COLLECTED', 'Aggregator', { count: 1 }),
      row('RECEIVED', 'Aggregator'),
      row('RECEIVED', 'Aggregator'),
      row('RECEIVED', 'Aggregator'),
      row('MERGED', 'Aggregator'),
    ]);
    expect(lines.map((l) => [l.kind, l.repeat, l.count])).toEqual([
      ['COLLECTED', 1, 3],
      ['RECEIVED', 3, 1],
      ['MERGED', 1, 1],
    ]);
  });

  it('keeps steps apart when the organisation, the process steps or the order differ', () => {
    const lines = collapseProcess([
      row('RECEIVED', 'A'),
      row('RECEIVED', 'B'),
      row('PROCESSED', 'B', { steps: ['DRY'] }),
      row('PROCESSED', 'B', { steps: ['GRIND'] }),
      row('RECEIVED', 'B'),
    ]);
    expect(lines).toHaveLength(5);
    expect(lines.every((l) => l.repeat === 1)).toBe(true);
  });

  it('does not change its input', () => {
    const input = [row('RECEIVED', 'A'), row('RECEIVED', 'A')];
    collapseProcess(input);
    expect(input).toEqual([row('RECEIVED', 'A'), row('RECEIVED', 'A')]);
  });
});
