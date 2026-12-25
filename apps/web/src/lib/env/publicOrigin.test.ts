import { describe, expect, it } from 'vitest';

import { PublicOriginError, publicWebOrigin } from './publicOrigin';

describe('publicWebOrigin (passport QR + links)', () => {
  it('uses PUBLIC_WEB_ORIGIN when set, without a trailing slash or path', () => {
    expect(
      publicWebOrigin({ PUBLIC_WEB_ORIGIN: 'https://herbproof.example/', NODE_ENV: 'production' }),
    ).toBe('https://herbproof.example');
    expect(
      publicWebOrigin({
        PUBLIC_WEB_ORIGIN: 'https://a.example',
        VERCEL_PROJECT_PRODUCTION_URL: 'b.vercel.app',
        NODE_ENV: 'production',
      }),
    ).toBe('https://a.example');
  });

  it('on Vercel without it: https:// + VERCEL_PROJECT_PRODUCTION_URL', () => {
    expect(
      publicWebOrigin({
        VERCEL_PROJECT_PRODUCTION_URL: 'herbproof.vercel.app',
        NODE_ENV: 'production',
      }),
    ).toBe('https://herbproof.vercel.app');
    // Blank values count as unset.
    expect(
      publicWebOrigin({
        PUBLIC_WEB_ORIGIN: '  ',
        VERCEL_PROJECT_PRODUCTION_URL: 'herbproof.vercel.app',
        NODE_ENV: 'production',
      }),
    ).toBe('https://herbproof.vercel.app');
  });

  it('never falls back to localhost in production', () => {
    expect(() => publicWebOrigin({ NODE_ENV: 'production' })).toThrow(PublicOriginError);
    expect(() => publicWebOrigin({ NODE_ENV: 'production', PUBLIC_WEB_ORIGIN: '' })).toThrow(
      PublicOriginError,
    );
  });

  it('localhost only in development and tests', () => {
    expect(publicWebOrigin({ NODE_ENV: 'development' })).toBe('http://localhost:3000');
    expect(publicWebOrigin({})).toBe('http://localhost:3000');
  });

  it('refuses a value that is not a URL', () => {
    expect(() => publicWebOrigin({ PUBLIC_WEB_ORIGIN: 'herbproof.example' })).toThrow();
  });
});
