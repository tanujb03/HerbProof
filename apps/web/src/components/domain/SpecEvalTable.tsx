'use client';

// SpecEvalTable (DS §9.9): Parameter (name + mono code) · Result (mono value + unit, "< LOQ" shown as
// such with the evaluator's note) · Limit · Verdict (StatusBadge) · Rule. Rows 40 px; NON_CONFORMING
// rows get a 3 px saffron left bar on the investigation tint; MISSING rows a resin bar. The header
// carries the overall verdict as a large chip and "Spec v2 · pinned on TO-…".
import { useTranslations } from 'next-intl';

import { cn } from '@/lib/utils';

import { StatusBadge } from './StatusBadge';

import type { EvaluationDTO } from '@herbproof/shared';

const LOQ = /^<\s*LOQ$/i;

export interface SpecEvalTableProps {
  evaluation: Pick<EvaluationDTO, 'overall' | 'specVersion' | 'rows'>;
  /** The test order the spec version is pinned on (shown in the header). */
  pinnedOn?: string | null;
  className?: string;
}

export function SpecEvalTable({ evaluation, pinnedOn, className }: SpecEvalTableProps) {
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
      <div className="overflow-x-auto">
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
              const loq = r.value !== null && LOQ.test(r.value);
              return (
                <tr
                  key={r.code}
                  data-verdict={r.verdict}
                  className={cn(
                    'h-[40px] border-t border-divider',
                    r.verdict === 'NON_CONFORMING' && 'bg-inv-bg',
                  )}
                >
                  <td
                    className={cn(
                      'px-[12px] py-[6px]',
                      r.verdict === 'NON_CONFORMING' && 'shadow-[inset_3px_0_0_var(--saffron)]',
                      r.verdict === 'MISSING' && 'shadow-[inset_3px_0_0_var(--resin)]',
                    )}
                  >
                    <span className="block text-text-sm text-fg">{r.name}</span>
                    <span className="block font-mono text-[11px] leading-[14px] text-fg-muted">
                      {r.code}
                    </span>
                  </td>
                  <td className="tnum px-[12px] text-right font-mono text-text-sm text-fg">
                    {r.value === null ? (
                      <span className="text-fg-faint">—</span>
                    ) : loq ? (
                      <span className="text-fg-muted">{'< LOQ'}</span>
                    ) : (
                      <>
                        {r.value}
                        {r.unit && <span className="ml-[0.25em] text-fg-muted">{r.unit}</span>}
                      </>
                    )}
                  </td>
                  <td className="tnum px-[12px] font-mono text-text-sm text-fg">
                    {r.limit ? (
                      <>
                        {r.limit}
                        {r.unit && <span className="ml-[0.25em] text-fg-muted">{r.unit}</span>}
                      </>
                    ) : (
                      <span className="text-fg-faint">—</span>
                    )}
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
    </div>
  );
}
