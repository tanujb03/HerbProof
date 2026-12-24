import { describe, expect, it } from 'vitest';

import { renderIntl } from '@/test/intl';

import { SpecBand, bandGeometry } from './SpecBand';

describe('SpecBand', () => {
  it('places the zone and the marker for MAX, MIN and RANGE limits', () => {
    expect(bandGeometry({ limitType: 'MAX', min: null, max: '10' }, 5)).toEqual({
      zone: [0, (10 / 15) * 100],
      marker: (5 / 15) * 100,
    });
    expect(bandGeometry({ limitType: 'MIN', min: '2', max: null }, 1)?.marker).toBe(25);
    expect(bandGeometry({ limitType: 'RANGE', min: '5', max: '8' }, 100)?.marker).toBe(100);
    expect(bandGeometry({ limitType: 'REPORT_ONLY', min: null, max: null }, 1)).toBeNull();
  });

  it('turns the marker saffron when out of spec; draws nothing for report-only', () => {
    const { getByTestId, rerender, container } = renderIntl(
      <SpecBand spec={{ limitType: 'MAX', min: null, max: '10' }} value={14.2} out />,
    );
    expect(getByTestId('band-marker').className).toMatch(/bg-saffron/);
    rerender(
      <SpecBand spec={{ limitType: 'REPORT_ONLY', min: null, max: null }} value={1} out={false} />,
    );
    expect(container.firstChild).toBeNull();
  });
});
