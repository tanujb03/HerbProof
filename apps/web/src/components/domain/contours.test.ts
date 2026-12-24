import { describe, expect, it } from 'vitest';

import { contourPaths } from './contours';

describe('Trace contour lines', () => {
  it('3–5 closed paths inside the box, the same for the same code', () => {
    const a = contourPaths('PWD-01A');
    expect(a.length).toBeGreaterThanOrEqual(3);
    expect(a.length).toBeLessThanOrEqual(5);
    for (const d of a) {
      expect(d).toMatch(/^M[\d.]+,[\d.]+L/);
      for (const [, x, y] of d.matchAll(/(-?[\d.]+),(-?[\d.]+)/g)) {
        expect(Number(x)).toBeGreaterThanOrEqual(0);
        expect(Number(x)).toBeLessThanOrEqual(1200);
        expect(Number(y)).toBeGreaterThanOrEqual(0);
        expect(Number(y)).toBeLessThanOrEqual(520);
      }
    }
    expect(contourPaths('PWD-01A')).toBe(a); // cached
    expect(contourPaths('COL-A-01').join()).not.toBe(a.join());
  });
});
