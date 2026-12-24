'use client';

// SpecEvalTable (DS §9.9): Parameter (name + mono code) · Result (mono value + unit, "< LOQ" shown as
// such with the evaluator's note) · Limit · Verdict (StatusBadge) · Rule. Rows 40 px; NON_CONFORMING
// rows get a 3 px saffron left bar on the investigation tint; MISSING rows a resin bar. The header
// carries the overall verdict as a large chip and "Spec v2 · pinned on TO-…".
// Phones (< 768 px, screen 18 v1.4): the rows stack — parameter + verdict chip, then result vs limit,
// then the rule — so every verdict is visible without sideways scrolling. Only one of the two
// layouts is displayed (the other is display:none, so assistive tech reads it once).
import { useTranslations } from 'next-intl';

import { cn } from '@/lib/utils';

import { StatusBadge } from './StatusBadge';

import type { EvaluationDTO } from '@herbproof/shared';
import type { ReactNode } from 'react';

const LOQ = /^<\s*LOQ$/i;

type Row = SpecEvalTableProps['evaluation']['rows'][number];

function ResultValue({ r }: { r: Row }) {
  if (r.value === null) return <span className="text-fg-faint">—</span>;
  if (LOQ.test(r.value)) return <span className="text-fg-muted">{'< LOQ'}</span>;
  return (
    <>
      {r.value}
      {r.unit && <span className="ml-[0.25em] text-fg-muted">{r.unit}</span>}
    </>
  );
}

function LimitValue({ r }: { r: Row }) {
  if (!r.limit) return <span className="text-fg-faint">—</span>;
  return (
    <>
      {r.limit}
      {r.unit && <span className="ml-[0.25em] text-fg-muted">{r.unit}</span>}
    </>
  );
}

const bar = (r: Row) =>
  cn(
    r.verdict === 'NON_CONFORMING' && 'shadow-[inset_3px_0_0_var(--saffron)]',
    r.verdict === 'MISSING' && 'shadow-[inset_3px_0_0_var(--resin)]',
  );

export interface SpecEvalTableProps {
  evaluation: Pick<EvaluationDTO, 'overall' | 'specVersion' | 'rows'>;
  /** The test order the spec version is pinned on (shown in the header). */
  pinnedOn?: string | null;
  /** Shown instead of the rows when there are none (e.g. the QA verdict card's failing-only view). */
  emptyNote?: ReactNode;
  className?: string;
}

export function SpecEvalTable({ evaluation, pinnedOn, emptyNote, className }: SpecEvalTableProps) {
  const t = useTranslations('evalTable');
  return (
    <div className={cn('overflow-hidden rounded-md border border-border bg-bg-card', className)}>
      <div className="flex flex-wrap items-center gap-[12px] border-b border-divider px-[16px] py-[12px]">
        <StatusBadge
          kind="verdict"
          value={evaluation.overall}
          className="h-[32px] px-[12px] text-text-sm font-semibold [&_svg]:size-[16px]"
        />
        <span className="font-mono text-text-2xs text-fg-muted">
          {pinnedOn
            ? t('pinned', { version: evaluation.specVersion, code: pinnedOn })
            : t('spec', { version: evaluation.specVersion })}
        </span>
      </div>
      {evaluation.rows.length === 0 && emptyNote ? (
        <p className="px-[16px] py-[14px] text-text-sm">{emptyNote}</p>
      ) : (
        <>
          <ul aria-label={t('caption')} className="md:hidden">
            {evaluation.rows.map((r) => (
              <li
                key={r.code}
                data-verdict={r.verdict}
                className={cn(
                  'flex flex-col gap-[6px] border-t border-divider px-[14px] py-[10px] first:border-t-0',
                  r.verdict === 'NON_CONFORMING' && 'bg-inv-bg',
                  bar(r),
                )}
              >
                <div className="flex items-start justify-between gap-[10px]">
                  <div className="min-w-0">
                    <span className="block text-text-sm text-fg">{r.name}</span>
                    <span className="block font-mono text-[11px] leading-[14px] text-fg-muted">
                      {r.code}
                    </span>
                  </div>
                  <StatusBadge kind="verdict" value={r.verdict} className="shrink-0" />
                </div>
                <p className="tnum flex flex-wrap items-baseline gap-x-[8px] font-mono text-text-sm text-fg">
                  <span className="sr-only">{t('result')}</span>
                  <span>
                    <ResultValue r={r} />
                  </span>
                  <span aria-hidden className="text-fg-faint">
                    ·
                  </span>
                  <span className="sr-only">{t('limit')}</span>
                  <span>
                    <LimitValue r={r} />
                  </span>
                </p>
                <p className="text-text-xs text-fg-muted">
                  <span className="font-mono">{r.rule}</span>
                  {r.note && <span className="block">{r.note}</span>}
                </p>
              </li>
            ))}
          </ul>
          <div className="hidden overflow-x-auto md:block">
            <table className="w-full border-collapse text-left">
              <caption className="sr-only">{t('caption')}</caption>
              <thead>
                <tr className="h-[36px] bg-bg-subtle font-mono text-text-2xs uppercase tracking-[0.08em] text-fg-muted">
                  <th scope="col" className="px-[12px] font-normal">
                    {t('parameter')}
                  </th>
                  <th scope="col" className="px-[12px] text-right font-normal">
                    {t('result')}
                  </th>
                  <th scope="col" className="px-[12px] font-normal">
                    {t('limit')}
                  </th>
                  <th scope="col" className="px-[12px] font-normal">
                    {t('verdict')}
                  </th>
                  <th scope="col" className="px-[12px] font-normal">
                    {t('rule')}
                  </th>
                </tr>
              </thead>
              <tbody>
                {evaluation.rows.map((r) => {
                  return (
                    <tr
                      key={r.code}
                      data-verdict={r.verdict}
                      className={cn(
                        'h-[40px] border-t border-divider',
                        r.verdict === 'NON_CONFORMING' && 'bg-inv-bg',
                      )}
                    >
                      <td className={cn('px-[12px] py-[6px]', bar(r))}>
                        <span className="block text-text-sm text-fg">{r.name}</span>
                        <span className="block font-mono text-[11px] leading-[14px] text-fg-muted">
                          {r.code}
                        </span>
                      </td>
                      <td className="tnum px-[12px] text-right font-mono text-text-sm text-fg">
                        <ResultValue r={r} />
                      </td>
                      <td className="tnum px-[12px] font-mono text-text-sm text-fg">
                        <LimitValue r={r} />
                      </td>
                      <td className="px-[12px]">
                        <StatusBadge kind="verdict" value={r.verdict} />
                      </td>
                      <td className="px-[12px] text-text-xs text-fg-muted">
                        <span className="block font-mono">{r.rule}</span>
                        {r.note && <span className="block">{r.note}</span>}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}
