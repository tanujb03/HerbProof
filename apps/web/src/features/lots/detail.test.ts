import { describe, expect, it } from 'vitest';

import { dispositionSummary, eventKind, ledgerLines, toTimeline } from './detail';

describe('lot detail helpers', () => {
  it('maps commands to timeline kinds', () => {
    expect(eventKind('qa.decide')).toBe('decided');
    expect(eventKind('transfer.receive')).toBe('transfer');
    expect(eventKind('investigation.raise')).toBe('investigation');
    expect(eventKind('lot.recall')).toBe('investigation');
    expect(eventKind('lot.createDraft')).toBe('draft');
    expect(eventKind('operation.merge')).toBe('operation');
  });

  it('keeps before/after only for own events (R12)', () => {
    const events = toTimeline(
      [
        {
          id: '1',
          command: 'lot.submit',
          at: 'a',
          via: 'UI',
          org: { name: 'A' },
          own: true,
          after: { x: 1 },
        },
        {
          id: '2',
          command: 'transfer.receive',
          at: 'b',
          via: 'COPILOT',
          org: { name: 'B' },
          own: false,
          after: { y: 2 },
        },
      ],
      (c) => c.toUpperCase(),
    );
    expect(events[0]).toMatchObject({ title: 'LOT.SUBMIT', after: { x: 1 } });
    expect(events[1]).not.toHaveProperty('after');
    expect(events[1]).toMatchObject({ kind: 'transfer', via: 'COPILOT', org: 'B' });
  });

  it('summarises the latest decided review, largest share first', () => {
    const parts = dispositionSummary([
      {
        id: 'r',
        code: 'QA-1',
        status: 'DECIDED',
        qtyUnderReviewG: '179500',
        decidedAt: null,
        decisionReason: null,
        deciderName: null,
        allocations: [
          { kind: 'QUARANTINE', g: '29500', childLotCode: 'A' },
          { kind: 'REJECT', g: '150000', childLotCode: 'B' },
        ],
      },
    ]);
    expect(parts).toEqual([
      { kind: 'REJECT', g: 150000n },
      { kind: 'QUARANTINE', g: 29500n },
    ]);
    expect(dispositionSummary([])).toEqual([]);
  });

  it('adds the on-hand quantity to the ledger lines', () => {
    expect(
      ledgerLines({
        inG: '100000',
        inKind: 'DECLARED',
        onHandG: '40000',
        damagedG: '0',
        sampledG: '500',
        lines: [
          { kind: 'output', category: 'SPLIT', g: '59500' },
          { kind: 'sample', category: 'SAMPLE', g: '500' },
        ],
      }),
    ).toEqual([
      { g: 59500n, kind: 'output', category: 'SPLIT' },
      { g: 500n, kind: 'sample', category: 'SAMPLE' },
      { g: 40000n, kind: 'output', category: 'ON_HAND' },
    ]);
  });
});
