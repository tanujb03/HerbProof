import { describe, expect, it } from 'vitest';

import { codeOf, familyOf, linkOf } from './format';

describe('notification format', () => {
  it('finds the record code', () => {
    expect(codeOf({ lotCode: 'PWD-01A' })).toBe('PWD-01A');
    expect(codeOf({ review: 'QA-2026-000001' })).toBe('QA-2026-000001');
    expect(codeOf({ testOrder: 'TO-2026-000041' })).toBe('TO-2026-000041');
    expect(codeOf({})).toBe('');
  });
  it('colours by kind', () => {
    expect(familyOf('LOT_RECALLED')).toBe('bad');
    expect(familyOf('INVESTIGATION_RAISED')).toBe('investigation');
    expect(familyOf('TRANSFER_INCOMING')).toBe('warn');
    expect(familyOf('TRANSFER_RECEIVED')).toBe('ok');
    expect(familyOf('RESULT_SET_SUBMITTED')).toBe('warn');
    expect(familyOf('SOMETHING_NEW')).toBe('neutral');
  });
  it('links only inside the app', () => {
    expect(linkOf({ link: '/app/lots/X' })).toBe('/app/lots/X');
    expect(linkOf({ link: 'https://evil.example' })).toBeNull();
    expect(linkOf({ link: '//evil.example' })).toBeNull();
  });
});
