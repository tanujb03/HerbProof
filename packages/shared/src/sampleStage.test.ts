import { describe, expect, it } from 'vitest';

import { sampleStage } from './schemas/lab.js';

describe('sampleStage (screen 15)', () => {
  it('follows the sample and its newest order', () => {
    expect(sampleStage('CREATED', null)).toBe('NOT_SENT');
    expect(sampleStage('CREATED', { status: 'REQUESTED', latestResultSetStatus: null })).toBe(
      'NOT_SENT',
    );
    expect(sampleStage('SENT', { status: 'REQUESTED', latestResultSetStatus: null })).toBe(
      'AT_LAB',
    );
    expect(sampleStage('RECEIVED', { status: 'IN_PROGRESS', latestResultSetStatus: 'DRAFT' })).toBe(
      'AT_LAB',
    );
    expect(
      sampleStage('RECEIVED', { status: 'IN_PROGRESS', latestResultSetStatus: 'RETURNED' }),
    ).toBe('RETURNED');
    expect(sampleStage('RECEIVED', { status: 'SIGNED', latestResultSetStatus: 'SIGNED' })).toBe(
      'SIGNED',
    );
    expect(sampleStage('REJECTED', { status: 'REJECTED', latestResultSetStatus: null })).toBe(
      'CLOSED',
    );
  });
});
