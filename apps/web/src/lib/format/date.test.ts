import { describe, expect, it } from 'vitest';

import { formatClock, formatDate, formatStamp } from './date';

describe('format', () => {
  it('stamps in Asia/Kolkata with Western digits', () => {
    // 05:12 UTC = 10:42 IST
    expect(formatStamp('2026-12-14T05:12:00Z')).toBe('14 DEC 2026 · 10:42');
    expect(formatClock('2026-12-14T05:12:00Z')).toBe('10:42');
    expect(formatDate('2026-12-14T05:12:00Z')).toBe('14 Dec 2026');
  });
  it('crosses midnight by the Indian date', () => {
    expect(formatDate('2026-12-14T19:00:00Z')).toBe('15 Dec 2026');
  });
});
