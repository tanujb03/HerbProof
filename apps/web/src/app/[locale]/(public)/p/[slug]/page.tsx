// Public passport (screen 29, P73, SDD §12.7): a server component that fetches the public API and
// renders ONLY the strict PassportDTO (parsed here too: a stray field fails, it never renders).
// The API builds it on the strict public lot view (toPublicLotView): no raw values, no personal
// data. Olive band (logo, "Lot passport", synthetic badge, material kicker, the code in Unbounded
// 64, holder / issuer / published line, a server-drawn QR), a status banner overlapping it
// (investigation / recalled / verified / none), Origin and Process cards, the tests summary by
// parameter group (result + evidence badges, never values), the disclaimer, and two actions.
// The only client JS is "Copy link". Light by default; dark follows `hp.theme` (root theme script).
// The QR stays dark on paper in both themes: inverted codes fail on many phone scanners.
// 10a: the specimen thumbnail sits left of the code (64 px, 48 on phones); consecutive identical
// process steps collapse into one line; MI-34 (CSS only) reveals the specimen, cards and QR.
import { Radar, TriangleAlert } from 'lucide-react';
import { notFound } from 'next/navigation';
import { getLocale, getTranslations } from 'next-intl/server';

import { SpecimenThumb } from '@/components/domain/SpecimenThumb';
import { familyClasses, familyIcon, type StatusFamily } from '@/components/domain/status';
import { DrawTick } from '@/components/motion/DrawTick';
import { CopyLink } from '@/features/passport/CopyLink';
import { collapseProcess } from '@/features/passport/process';
import { qrPath } from '@/features/passport/qr';
import { publicWebOrigin } from '@/lib/env/publicOrigin';
import { formatDate } from '@/lib/format/date';
import { getPathname } from '@/lib/i18n/navigation';
import { cn } from '@/lib/utils';
import { PassportDTO } from '@herbproof/shared';

import type { Metadata } from 'next';
import type { CSSProperties } from 'react';

export const revalidate = 0;

const API = process.env.API_ORIGIN ?? 'http://localhost:4000';

async function load(slug: string): Promise<PassportDTO | null> {
  const res = await fetch(`${API}/api/public/passport/${encodeURIComponent(slug)}`, {
    cache: 'no-store',
  });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`passport ${String(res.status)}`);
  const body = (await res.json()) as { data: unknown };
  return PassportDTO.parse(body.data);
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const p = await load(slug);
  const t = await getTranslations('passport');
  if (!p) return { robots: { index: false } };
  return {
    title: t('metaTitle', { code: p.lot.code ?? '—' }),
    // Sandbox passports are synthetic demo data: keep them out of search results.
    robots: p.sandbox ? { index: false, follow: false } : undefined,
  };
}

const RESULT_FAMILY: Record<PassportDTO['tests'][number]['result'], StatusFamily> = {
  CONFORMING: 'ok',
  NON_CONFORMING: 'bad',
  MISSING: 'warn',
  NOT_TESTED: 'neutral',
};

export default async function PassportPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const p = await load(slug);
  if (!p) notFound();
  const t = await getTranslations('passport');
  const locale = await getLocale();
  const tPart = await getTranslations('lots.part');
  const tForm = await getTranslations('lots.form');
  const tVerdict = await getTranslations('status.verdict');
  const tStep = await getTranslations('ops.process.step');

  // From configuration (lib/env/publicOrigin: PUBLIC_WEB_ORIGIN, else Vercel's production domain),
  // never from request headers: the page is CDN-cacheable, and a forged
  // X-Forwarded-Host must not put another domain into the QR or the copied link.
  const url = `${publicWebOrigin()}/p/${encodeURIComponent(p.slug)}`;
  const qr = qrPath(url);

  const m = p.lot.material;
  const name = m.commonNames[0];
  const kicker = [name, m.botanicalName, tPart(m.plantPart), tForm(p.lot.form)]
    .filter(Boolean)
    .join(' · ');
  // Verified: something lab-signed conforms and nothing fails or is missing (groups the spec
  // doesn't test, e.g. markers on Shatavari, are neutral).
  const allConform =
    p.tests.some((x) => x.result === 'CONFORMING' && x.evidence) &&
    p.tests.every((x) => x.result === 'CONFORMING' || x.result === 'NOT_TESTED');
  const banner =
    p.lot.alert === 'RECALLED'
      ? 'recalled'
      : p.lot.alert === 'UNDER_INVESTIGATION'
        ? 'investigation'
        : allConform
          ? 'verified'
          : null;
  const places = p.origin.places.map((x) =>
    x.district ? t('origin.region', { district: x.district, state: x.state }) : x.state,
  );
  const wild = Number(p.origin.wildPct);
  const steps = collapseProcess(p.process);
  // MI-34: cards fade up 80 ms apart (the CSS caps the stagger at five).
  const card = (i: number) => ({ '--i': i }) as CSSProperties;

  return (
    <main className="min-h-screen bg-bg-canvas pb-[48px] text-fg">
      <header className="bg-olive px-[24px] pb-[48px] pt-[24px] text-cream">
        <div className="mx-auto flex max-w-[960px] flex-col gap-[24px]">
          <div className="flex flex-wrap items-center justify-between gap-[12px]">
            <span className="font-display text-[14px] font-semibold">
              HERBPROOF<span className="text-lime">●</span>
              <span className="ml-[8px] font-mono text-[11px] uppercase tracking-[0.08em] text-cream/70">
                {t('band.title')}
              </span>
            </span>
            {p.sandbox && (
              <span className="rounded-sm border border-cream/25 bg-ink/40 px-[8px] py-[3px] font-mono text-[11px] uppercase text-cream/80">
                {t('band.synthetic')}
              </span>
            )}
          </div>
          <div className="flex flex-wrap items-end justify-between gap-[32px]">
            <div className="flex min-w-0 flex-col gap-[8px]">
              <p className="font-mono text-[11px] uppercase tracking-[0.08em] text-cream/70">
                {kicker}
              </p>
              <div className="flex min-w-0 items-center gap-[16px]">
                <SpecimenThumb
                  flagged={p.lot.alert === 'UNDER_INVESTIGATION'}
                  recalled={p.lot.alert === 'RECALLED'}
                  className="passport-specimen"
                />
                <h1 className="min-w-0 break-words font-display text-[34px] font-semibold leading-none tracking-[-0.02em] sm:text-[64px]">
                  {p.lot.code ?? '—'}
                </h1>
              </div>
              <p className="text-[14px] text-cream/70">
                {t('band.line', {
                  holder: p.lot.holderName,
                  issuer: p.issuer.name,
                  date: formatDate(p.publishedAt),
                })}
              </p>
            </div>
            <svg
              role="img"
              aria-label={t('band.qr')}
              viewBox={`-2 -2 ${String(qr.size + 4)} ${String(qr.size + 4)}`}
              shapeRendering="crispEdges"
              className="passport-qr size-[120px] shrink-0 rounded-md bg-cream text-ink"
            >
              <path d={qr.d} fill="currentColor" />
            </svg>
          </div>
        </div>
      </header>

      <div className="mx-auto -mt-[24px] flex max-w-[960px] flex-col gap-[24px] px-[24px]">
        {banner && (
          // The status tints are translucent in the night lab: a canvas backing keeps the olive band
          // from showing through where the banner overlaps it.
          <div className="rounded-md bg-bg-canvas">
            <div
              role="status"
              style={card(0)}
              className={cn(
                'passport-card flex flex-wrap items-center gap-[16px] rounded-md px-[20px] py-[16px]',
                banner === 'investigation' && 'border border-dashed border-saffron bg-inv-bg',
                banner === 'recalled' && 'border border-bad-border bg-bad-bg',
                banner === 'verified' && 'border border-ok-border bg-ok-bg',
              )}
            >
              {banner === 'investigation' ? (
                <Radar aria-hidden className="size-[20px] text-bad-fg" />
              ) : banner === 'recalled' ? (
                <TriangleAlert aria-hidden className="size-[20px] text-bad-fg" />
              ) : (
                // MI-34: the verified badge draws its tick (MI-15, larger).
                <span
                  aria-hidden
                  className="grid size-[24px] shrink-0 place-items-center rounded-pill border-2 border-ok-fg"
                >
                  <DrawTick className="size-[14px]" />
                </span>
              )}
              <div className="flex-1">
                <p
                  className={cn(
                    'font-semibold',
                    banner === 'verified' ? 'text-ok-fg' : 'text-bad-fg',
                  )}
                >
                  {banner === 'investigation'
                    ? p.lot.alertSince
                      ? t('banner.investigationSince', { date: formatDate(p.lot.alertSince) })
                      : t('banner.investigation')
                    : banner === 'recalled'
                      ? t('banner.recalled')
                      : t('banner.verified')}
                </p>
                <p className="text-[13px] text-fg-muted">
                  {banner === 'investigation'
                    ? t('banner.investigationBody')
                    : banner === 'recalled'
                      ? t('banner.recalledBody', {
                          date: p.lot.alertSince ? formatDate(p.lot.alertSince) : '—',
                        })
                      : t('banner.verifiedBody')}
                </p>
              </div>
            </div>
          </div>
        )}

        <div className="grid gap-[16px] md:grid-cols-2">
          <section
            style={card(1)}
            className="passport-card flex flex-col gap-[12px] rounded-md border border-border bg-bg-card p-[20px]"
          >
            <h2 className="font-mono text-[11px] uppercase tracking-[0.08em] text-fg-muted">
              {t('origin.title')}
            </h2>
            <p className="text-[18px] font-semibold">
              {places.length ? places.join(' · ') : t('origin.none')}
            </p>
            <div aria-hidden className="flex h-[8px] overflow-hidden rounded-xs bg-bg-subtle">
              <span className="bg-ok-fg" style={{ width: `${String(wild)}%` }} />
              <span className="bg-resin" style={{ width: `${String(100 - wild)}%` }} />
            </div>
            <p className="font-mono text-[12px] uppercase text-fg-muted">
              {t('origin.wild')} {p.origin.wildPct}% · {t('origin.cultivated')}{' '}
              {p.origin.cultivatedPct}% ·{' '}
              {t('origin.collectorLots', {
                count: p.origin.sourceLotCount,
                n: String(p.origin.sourceLotCount),
              })}
              {p.origin.harvestYears.length > 0 &&
                ` · ${t('origin.harvest', { years: p.origin.harvestYears.join(', ') })}`}
            </p>
          </section>
          <section
            style={card(2)}
            className="passport-card flex flex-col gap-[12px] rounded-md border border-border bg-bg-card p-[20px]"
          >
            <h2 className="font-mono text-[11px] uppercase tracking-[0.08em] text-fg-muted">
              {t('process.title')}
            </h2>
            {p.process.length === 0 ? (
              <p className="text-[14px] text-fg-muted">{t('process.none')}</p>
            ) : (
              <ol className="list-decimal pl-[18px] text-[14px] leading-[26px]">
                {steps.map((s, i) => (
                  <li key={i}>
                    {s.kind === 'COLLECTED'
                      ? t('process.kind.COLLECTED', { count: s.count, n: String(s.count) })
                      : s.repeat > 1
                        ? t('process.repeat', {
                            step: t(`process.kind.${s.kind}`),
                            count: s.repeat,
                            n: String(s.repeat),
                          })
                        : t(`process.kind.${s.kind}`)}
                    {s.steps.length > 0 && `: ${s.steps.map((x) => tStep(x)).join(' · ')}`}
                    {s.orgName && (
                      <span className="text-fg-muted">
                        {' '}
                        · {t('process.by', { org: s.orgName })}
                      </span>
                    )}
                  </li>
                ))}
              </ol>
            )}
          </section>
        </div>

        <section
          style={card(3)}
          className="passport-card flex flex-col gap-[12px] rounded-md border border-border bg-bg-card p-[20px]"
        >
          <h2 className="font-mono text-[11px] uppercase tracking-[0.08em] text-fg-muted">
            {t('tests.summary')}
          </h2>
          {p.tests.length === 0 ? (
            <p className="text-[14px] text-fg-muted">{t('tests.none')}</p>
          ) : (
            <table className="w-full border-collapse text-left text-[13px]">
              <thead>
                <tr className="h-[36px] bg-bg-subtle font-mono text-[11px] uppercase tracking-[0.08em] text-fg-muted">
                  <th scope="col" className="px-[12px] font-normal">
                    {t('tests.group')}
                  </th>
                  <th scope="col" className="px-[12px] font-normal">
                    {t('tests.result')}
                  </th>
                  <th scope="col" className="px-[12px] font-normal">
                    {t('tests.evidence')}
                  </th>
                </tr>
              </thead>
              <tbody>
                {p.tests.map((x) => {
                  const fam = RESULT_FAMILY[x.result];
                  const Icon = familyIcon[fam];
                  return (
                    <tr key={x.group} className="h-[44px] border-t border-divider">
                      <td className="px-[12px]">{t(`tests.groups.${x.group}`)}</td>
                      <td className="px-[12px]">
                        <span
                          className={cn(
                            'inline-flex h-[22px] items-center gap-[6px] rounded-sm border px-[8px] text-[12px] font-medium',
                            familyClasses[fam],
                          )}
                        >
                          <Icon aria-hidden className="size-[14px]" />
                          {x.result === 'NOT_TESTED' ? t('tests.notTested') : tVerdict(x.result)}
                        </span>
                      </td>
                      <td className="px-[12px]">
                        {x.evidence ? (
                          <span className="whitespace-nowrap rounded-sm bg-ok-bg px-[6px] py-[2px] font-mono text-[11px] text-ok-fg">
                            {t('tests.labSigned')}
                          </span>
                        ) : (
                          <span className="text-fg-faint">—</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </section>

        <p className="max-w-[72ch] text-[12px] leading-[18px] text-fg-muted">{t('disclaimer')}</p>
        <div className="flex flex-wrap gap-[12px]">
          {/* A plain link (the landing is a full page load anyway): next-intl's Link needs the client
              i18n provider, which the public layout doesn't mount. */}
          <a
            href={getPathname({ href: '/', locale })}
            className="inline-flex h-[36px] items-center rounded-md border border-border bg-bg-card px-[14px] text-[14px] font-medium hover:bg-bg-subtle"
          >
            {t('actions.about')}
          </a>
          <CopyLink label={t('actions.copy')} done={t('actions.copied')} />
        </div>
      </div>
    </main>
  );
}
