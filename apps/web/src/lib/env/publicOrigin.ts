// The public base URL for passport QR codes and copied links (P73, 10a). Never from request
// headers: the passport is CDN-cacheable, and a forged X-Forwarded-Host must not reach a QR.
// 1. PUBLIC_WEB_ORIGIN, when set;
// 2. on Vercel, https:// + VERCEL_PROJECT_PRODUCTION_URL (the production domain Vercel sets on
//    every deployment, previews included, so a preview's QR still points at production);
// 3. outside production, http://localhost:3000;
// 4. in production with neither: an error. A printed QR that points at localhost is worse than a
//    page that fails loudly.

type Env = Partial<
  Record<'PUBLIC_WEB_ORIGIN' | 'VERCEL_PROJECT_PRODUCTION_URL' | 'NODE_ENV', string>
>;

const LOCAL = 'http://localhost:3000';

export class PublicOriginError extends Error {
  constructor() {
    super(
      'PUBLIC_WEB_ORIGIN is not set and VERCEL_PROJECT_PRODUCTION_URL is missing: refusing to build ' +
        'passport links on localhost in production.',
    );
    this.name = 'PublicOriginError';
  }
}

function clean(origin: string): string {
  const url = new URL(origin);
  return url.origin;
}

export function publicWebOrigin(env: Env = process.env): string {
  const set = env.PUBLIC_WEB_ORIGIN?.trim();
  if (set) return clean(set);
  const vercel = env.VERCEL_PROJECT_PRODUCTION_URL?.trim();
  if (vercel) return clean(`https://${vercel.replace(/^https?:\/\//, '')}`);
  if (env.NODE_ENV === 'production') throw new PublicOriginError();
  return LOCAL;
}
