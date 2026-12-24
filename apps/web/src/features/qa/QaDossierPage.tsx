'use client';

// QA dossier + decision (screen 20, `/app/qa/reviews/[id]`). Header with Trace lineage and Raise
// investigation (danger). Three summary cards: Evidence, Lab, Origin (with contribution shares).
// Verdict card: the overall chip and only the failing / missing rows ("Full evaluation →" shows
// all). Then the decision:
// - a disposition (ACTIVE lot): DispositionAllocator (R5: the parts sum to the quantity under
//   review), reason ≥ 10, the effect note; Decide (RESERVED, human-only) opens a dialog that repeats
//   the allocation, structured and spelled out, and the reason, and sends the dossier hash read
//   back (a changed dossier is refused);
// - a quarantine review: Release / Reject the whole lot, with a reason (release needs something new
//   since the quarantine, enforced by the API).
// R13: whoever created the lot can't decide it (disabled with the reason as a tooltip; the API
// refuses too). After the server confirms, MI-33: the stamp lands in the header, then the page goes
// to the parent lot. A decided review shows its stamp at rest and the decision.
import { FileText, Siren, Waypoints } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { useEffect, useState, type ReactNode } from 'react';

import {
  DispositionAllocator,
  isDispositionValid,
  type Disposition,
} from '@/components/domain/DispositionAllocator';
import { Notice } from '@/components/domain/Notice';
import { SpecEvalTable } from '@/components/domain/SpecEvalTable';
import { SpecimenChip } from '@/components/domain/SpecimenChip';
import { useReducedMotion } from '@/components/motion/config';
import { FadeUp } from '@/components/motion/FadeUp';
import { ErrorMessage } from '@/components/motion/ShakeOnError';
import { STAMP_LAND_MS, VerdictStamp, type Verdict } from '@/components/motion/VerdictStamp';
import { useBreadcrumbs } from '@/components/shell/breadcrumbs';
import { PageHeader } from '@/components/shell/PageHeader';
import { useActiveMembership } from '@/components/shell/useActiveMembership';
import { QueryBoundary } from '@/components/states/QueryBoundary';
import { CardSkeleton } from '@/components/states/Skeletons';
import { Button } from '@/components/ui/button';
import { Card, CardHeader } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { getOrgId } from '@/lib/api/orgStore';
import { useErrorText } from '@/lib/api/useErrorText';
import { formatStamp } from '@/lib/format/date';
import { formatKg } from '@/lib/format/qty';
import { Link, useRouter } from '@/lib/i18n/navigation';
import { notify } from '@/lib/toast';
import { spellKg, type DispositionKind, type DossierDTO } from '@herbproof/shared';

import { ReasonDialog } from '../lab/ReasonDialog';
import { useLineageCommand } from '../lineage/hooks';

import { useDossier, useQaCommand } from './hooks';
import { stampFor } from './stamp';

const KINDS = [
  ['ACCEPT', 'accept'],
  ['QUARANTINE', 'quarantine'],
  ['REJECT', 'reject'],
] as const satisfies readonly (readonly [DispositionKind, keyof Disposition])[];

const FAILING = new Set(['NON_CONFORMING', 'MISSING', 'INCONCLUSIVE']);

export function QaDossierPage({ reviewId }: { reviewId: string }) {
  const q = useDossier({ reviewId });
  return (
    <QueryBoundary query={q} skeleton={<CardSkeleton lines={8} />}>
      {q.data && <Dossier d={q.data} />}
    </QueryBoundary>
  );
}

function Dossier({ d }: { d: DossierDTO }) {
  const t = useTranslations('qa.dossier');
  const tList = useTranslations('qa.list');
  const tShell = useTranslations('shell');
  const tStatus = useTranslations('status');
  const tDisp = useTranslations('disposition');
  const tTrace = useTranslations('trace');
  const router = useRouter();
  const reduced = useReducedMotion();
  const { membership } = useActiveMembership();
  const isQa = (membership?.roles ?? []).includes('QA_MANAGER');
  const review = d.review;
  const lotCode = d.lot.code ?? '—';
  const tNav = useTranslations('shell.nav.items');
  useBreadcrumbs([{ label: tNav('qaReviews'), href: '/app/qa/reviews' }, { label: review.code }]);
  const material = d.lot.material.commonNames[0] ?? d.lot.material.botanicalName;
  const underG = BigInt(d.quantities.underReview.qtyG);
  const open = review.status === 'OPEN';
  const canDecide = open && isQa && !d.viewerIsCreator;

  // MI-33: set only when this screen's decision was confirmed by the server.
  const [played, setPlayed] = useState<Verdict | null>(null);
  const atRest = stampFor(d);
  const stamp = played ?? atRest;
  useEffect(() => {
    if (!played) return;
    const id = window.setTimeout(
      () => {
        router.push(`/app/lots/${encodeURIComponent(lotCode)}`);
      },
      (reduced ? 0 : STAMP_LAND_MS) + 900,
    );
    return () => {
      window.clearTimeout(id);
    };
  }, [played, reduced, router, lotCode]);
  const stampLabel = (v: Verdict) =>
    v === 'RELEASED'
      ? tList('rail.released')
      : v === 'REJECTED'
        ? tList('rail.rejected')
        : tStatus('review.DECIDED');

  const [raising, setRaising] = useState(false);
  const raise = useLineageCommand('investigation.raise');

  const guarded = (node: ReactNode) =>
    open && d.viewerIsCreator ? (
      <Tooltip>
        <TooltipTrigger asChild>
          <span tabIndex={0} aria-describedby="r13-tip">
            {node}
          </span>
        </TooltipTrigger>
        <TooltipContent id="r13-tip">{tList('r13')}</TooltipContent>
      </Tooltip>
    ) : (
      node
    );

  return (
    <>
      <PageHeader
        kicker={tShell('kicker.quality')}
        title={t('title', { code: review.code })}
        stamp={
          stamp ? (
            <VerdictStamp verdict={stamp} label={stampLabel(stamp)} play={played !== null} />
          ) : undefined
        }
        description={t('headerLine', {
          lot: lotCode,
          material,
          qty: formatKg(d.quantities.underReview.qtyG),
          spec: review.specVersion.specName,
          v: String(review.specVersion.version),
        })}
        actions={
          <>
            <Button variant="secondary" icon={<Waypoints aria-hidden />} asChild>
              <Link href={`/app/trace/${encodeURIComponent(lotCode)}`}>{t('traceLineage')}</Link>
            </Button>
            {isQa && (
              <Button
                variant="secondary"
                className="text-bad-fg"
                icon={<Siren aria-hidden />}
                onClick={() => {
                  setRaising(true);
                }}
              >
                {t('raise')}
              </Button>
            )}
          </>
        }
      />

      <div className="flex flex-col gap-[16px]">
        <FadeUp className="grid gap-[16px] lg:grid-cols-3">
          <EvidenceCard d={d} />
          <LabCard d={d} />
          <OriginCard d={d} />
        </FadeUp>

        <FadeUp index={1}>
          <VerdictCard d={d} />
        </FadeUp>

        <FadeUp index={2}>
          {!open ? (
            <DecisionCard d={d} />
          ) : d.kind === 'QUARANTINE' ? (
            <QuarantineCard
              d={d}
              canDecide={canDecide}
              guarded={guarded}
              onDecided={(v) => {
                setPlayed(v);
              }}
            />
          ) : (
            <DispositionCard
              d={d}
              underG={underG}
              canDecide={canDecide}
              guarded={guarded}
              onDecided={(v) => {
                setPlayed(v);
              }}
            />
          )}
        </FadeUp>
        <p className="font-mono text-[11px] text-fg-muted">
          {t('dossierHash', { hash: d.hash.slice(0, 12) })}
        </p>
      </div>

      <ReasonDialog
        open={raising}
        onOpenChange={setRaising}
        title={t('raiseTitle', { code: lotCode })}
        description={tTrace('raise.whatBody')}
        label={t('raiseLabel')}
        hint={tDisp('reasonHint')}
        confirm={t('raise')}
        pending={raise.isPending}
        onConfirm={async (reason) => {
          const res = await raise.mutateAsync({ rootLotId: d.lot.id, reason });
          setRaising(false);
          notify.success(t('raised', { n: String(res.data.orgsNotified) }));
        }}
      />
    </>
  );
}

function EvidenceCard({ d }: { d: DossierDTO }) {
  const t = useTranslations('qa.dossier');
  const tLots = useTranslations('lots.detail');
  const org = getOrgId();
  return (
    <Card aria-label={t('cards.evidence')}>
      <CardHeader title={t('cards.evidence')} />
      <p className="mb-[8px] font-mono text-[12px] text-fg-muted">
        {t('cards.evidenceCount', { count: d.evidence.length, n: String(d.evidence.length) })}
      </p>
      {d.evidence.length === 0 ? (
        <p className="text-text-sm text-fg-muted">{t('cards.noEvidence')}</p>
      ) : (
        <ul className="flex flex-col gap-[6px]">
          {d.evidence.slice(0, 5).map((e) => (
            <li key={e.id} className="flex min-w-0 items-center gap-[8px] text-text-sm">
              <FileText aria-hidden className="size-[16px] shrink-0 text-fg-muted" />
              <a
                className="min-w-0 truncate text-fg underline-offset-2 hover:underline"
                href={`/api/evidence/${e.id}/download${org ? `?org=${org}` : ''}`}
                aria-label={tLots('download', { name: e.fileName })}
              >
                {e.fileName}
              </a>
              <span className="ml-auto shrink-0 font-mono text-[11px] text-fg-muted">
                {e.linkedType}
              </span>
            </li>
          ))}
        </ul>
      )}
      {d.quantities.received && (
        <p className="mt-[10px] font-mono text-[11px] text-fg-muted">
          {t('cards.received', {
            received: d.quantities.received.receivedKg ?? '—',
            dispatched: d.quantities.received.dispatchedKg,
            code: d.quantities.received.transferCode,
          })}
        </p>
      )}
    </Card>
  );
}

function LabCard({ d }: { d: DossierDTO }) {
  const t = useTranslations('qa.dossier');
  return (
    <Card aria-label={t('cards.lab')}>
      <CardHeader title={t('cards.lab')} />
      <dl className="flex flex-col gap-[6px] text-text-sm">
        <dd className="text-fg">
          {t('cards.labLine', { order: d.testOrder.code, lab: d.testOrder.labOrgName })}
        </dd>
        <dd className="font-mono text-[12px] text-fg-muted">
          {t('cards.sample', { code: d.sample.code, qty: d.sample.qtyKg })}
        </dd>
        <dd className="font-mono text-[12px] text-fg-muted">
          {t('cards.resultSet', { v: String(d.resultSet.version) })}
        </dd>
        {d.resultSet.submittedByName && (
          <dd className="text-fg-muted">
            {t('cards.submittedBy', { name: d.resultSet.submittedByName })}
          </dd>
        )}
        {d.resultSet.signedAt && (
          <dd className="text-fg">
            {t('cards.signedBy', {
              name: d.resultSet.signedByName ?? '—',
              date: formatStamp(d.resultSet.signedAt),
            })}
          </dd>
        )}
      </dl>
    </Card>
  );
}

function OriginCard({ d }: { d: DossierDTO }) {
  const t = useTranslations('qa.dossier');
  return (
    <Card aria-label={t('cards.origin')}>
      <CardHeader title={t('cards.origin')} />
      {d.origins.length === 0 ? (
        <p className="text-text-sm text-fg-muted">{t('cards.noOrigin')}</p>
      ) : (
        <ul className="flex flex-col gap-[8px]">
          {d.origins.slice(0, 5).map((o) => (
            <li key={o.lotId} className="flex flex-col gap-[3px]">
              <span className="flex items-center justify-between gap-[8px]">
                <SpecimenChip code={o.code ?? '—'} href={null} />
                <span className="tnum font-mono text-[12px] text-fg">{o.sharePct} %</span>
              </span>
              <span className="truncate text-text-xs text-fg-muted">
                {o.originOrgName}
                {o.site?.district ? ` · ${o.site.district}` : ''}
              </span>
              <span aria-hidden className="h-[3px] overflow-hidden rounded-pill bg-bg-subtle">
                <span
                  className="block h-full origin-left bg-resin"
                  style={{ transform: `scaleX(${String(Number(o.sharePct) / 100)})` }}
                />
              </span>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

function VerdictCard({ d }: { d: DossierDTO }) {
  const t = useTranslations('qa.dossier');
  const [full, setFull] = useState(false);
  const failing = d.evaluation.rows.filter((r) => FAILING.has(r.verdict));
  const rows = full ? d.evaluation.rows : failing;
  return (
    <section aria-label={t('verdict')} className="flex flex-col gap-[10px]">
      <div className="flex items-center justify-between gap-[12px]">
        <h2 className="text-text-lg font-semibold text-fg">{t('verdict')}</h2>
        <Button
          variant="ghost"
          size="sm"
          onClick={() => {
            setFull(!full);
          }}
        >
          {full ? t('failingOnly') : t('fullEvaluation')}
        </Button>
      </div>
      <SpecEvalTable
        evaluation={{ ...d.evaluation, rows }}
        pinnedOn={d.testOrder.code}
        emptyNote={<span className="text-ok-fg">{t('allConform')}</span>}
      />
    </section>
  );
}

function DispositionCard({
  d,
  underG,
  canDecide,
  guarded,
  onDecided,
}: {
  d: DossierDTO;
  underG: bigint;
  canDecide: boolean;
  guarded: (n: ReactNode) => ReactNode;
  onDecided: (v: Verdict) => void;
}) {
  const t = useTranslations('qa.dossier');
  const tDisp = useTranslations('disposition');
  const tCommon = useTranslations('common');
  const locale = useLocale();
  const errorText = useErrorText();
  const [value, setValue] = useState<Disposition>({ accept: 0n, quarantine: 0n, reject: 0n });
  const [reason, setReason] = useState('');
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const decide = useQaCommand('qa.decide');
  const valid = isDispositionValid(underG, value, reason);
  const parts = KINDS.filter(([, k]) => value[k] > 0n);

  const submit = async () => {
    setError(null);
    try {
      const res = await decide.mutateAsync({
        reviewId: d.review.id,
        expectedRowVersion: d.review.rowVersion,
        reason: reason.trim(),
        allocations: parts.map(([kind, k]) => ({
          kind,
          qtyKg: formatKg(value[k]).replace(' kg', ''),
        })),
        dossierHash: d.hash,
      });
      setConfirming(false);
      notify.success(t('decided'));
      const kinds = new Set(res.data.allocations.map((a) => a.kind));
      onDecided(
        kinds.size === 1 && kinds.has('ACCEPT')
          ? 'RELEASED'
          : kinds.size === 1 && kinds.has('REJECT')
            ? 'REJECTED'
            : 'DECIDED',
      );
    } catch (e) {
      const { text, code } = errorText(e);
      setError(text);
      if (code === 'E_CONFLICT_VERSION') notify.error(text, code, tCommon('copyCode'));
    }
  };

  return (
    <Card aria-label={t('allocation')}>
      <CardHeader title={t('allocation')} />
      <DispositionAllocator
        underReviewG={underG}
        value={value}
        onChange={setValue}
        reason={reason}
        onReasonChange={setReason}
      />
      <p className="mt-[12px] text-text-xs text-fg-muted">{t('effect')}</p>
      <div className="mt-[16px] flex flex-wrap items-center justify-end gap-[12px]">
        <span className="mr-auto text-text-xs text-fg-muted">{t('reserved')}</span>
        {guarded(
          <Button
            disabled={!canDecide || !valid}
            onClick={() => {
              setError(null);
              setConfirming(true);
            }}
          >
            {tDisp('decide')}
          </Button>,
        )}
      </div>
      <Dialog open={confirming} onOpenChange={setConfirming}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t('decideTitle', { code: d.review.code })}</DialogTitle>
            <DialogDescription>{t('decideBody', { lot: d.lot.code ?? '—' })}</DialogDescription>
          </DialogHeader>
          <ul className="flex flex-col gap-[8px]">
            {parts.map(([kind, k]) => (
              <li
                key={kind}
                className="flex flex-col gap-[2px] border-b border-divider pb-[8px] last:border-b-0"
              >
                <span className="tnum font-mono text-text-sm text-fg">
                  {t('allocationLine', { kind: tDisp(kind), qty: formatKg(value[k]) })}
                </span>
                <span className="text-text-xs text-fg-muted">{spellKg(value[k], locale)}</span>
              </li>
            ))}
          </ul>
          <div>
            <p className="mb-[4px] font-mono text-[11px] uppercase tracking-[0.08em] text-fg-muted">
              {t('reasonLabel')}
            </p>
            <blockquote className="border-l-2 border-border pl-[10px] text-text-sm text-fg">
              {reason.trim()}
            </blockquote>
          </div>
          <ErrorMessage>{error}</ErrorMessage>
          <DialogFooter>
            <Button
              variant="secondary"
              onClick={() => {
                setConfirming(false);
              }}
            >
              {tCommon('cancel')}
            </Button>
            <Button loading={decide.isPending} onClick={() => void submit()}>
              {t('confirmDecide')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Card>
  );
}

function QuarantineCard({
  d,
  canDecide,
  guarded,
  onDecided,
}: {
  d: DossierDTO;
  canDecide: boolean;
  guarded: (n: ReactNode) => ReactNode;
  onDecided: (v: Verdict) => void;
}) {
  const t = useTranslations('qa.dossier');
  const tQ = useTranslations('qa.quarantine');
  const tDisp = useTranslations('disposition');
  const [which, setWhich] = useState<'release' | 'reject' | null>(null);
  const release = useQaCommand('qa.releaseQuarantine');
  const reject = useQaCommand('qa.rejectQuarantine');
  const code = d.lot.code ?? '—';
  return (
    <Card aria-label={tQ('title')}>
      <CardHeader title={tQ('title')} />
      <p className="text-text-sm text-fg">{tQ('body')}</p>
      <Notice tone="info" className="mt-[12px]">
        {tQ('needsNew')}
      </Notice>
      <div className="mt-[16px] flex flex-wrap items-center justify-end gap-[12px]">
        <span className="mr-auto text-text-xs text-fg-muted">{t('reserved')}</span>
        {guarded(
          <Button
            variant="secondary"
            className="text-bad-fg"
            disabled={!canDecide}
            onClick={() => {
              setWhich('reject');
            }}
          >
            {tQ('reject')}
          </Button>,
        )}
        {guarded(
          <Button
            disabled={!canDecide}
            onClick={() => {
              setWhich('release');
            }}
          >
            {tQ('release')}
          </Button>,
        )}
      </div>
      <ReasonDialog
        open={which !== null}
        onOpenChange={(o) => {
          if (!o) setWhich(null);
        }}
        title={which === 'reject' ? tQ('rejectTitle', { code }) : tQ('releaseTitle', { code })}
        label={tDisp('reason')}
        hint={tDisp('reasonHint')}
        confirm={which === 'reject' ? tQ('reject') : tQ('release')}
        pending={release.isPending || reject.isPending}
        onConfirm={async (reason) => {
          const input = {
            reviewId: d.review.id,
            expectedRowVersion: d.review.rowVersion,
            reason,
            dossierHash: d.hash,
          };
          if (which === 'reject') {
            await reject.mutateAsync(input);
            notify.success(tQ('rejectedToast', { code }));
            setWhich(null);
            onDecided('REJECTED');
          } else {
            await release.mutateAsync(input);
            notify.success(tQ('released', { code }));
            setWhich(null);
            onDecided('RELEASED');
          }
        }}
      />
    </Card>
  );
}

function DecisionCard({ d }: { d: DossierDTO }) {
  const t = useTranslations('qa.dossier');
  const tDisp = useTranslations('disposition');
  const r = d.review;
  return (
    <Card aria-label={t('decision')}>
      <CardHeader title={t('decision')} />
      {r.decidedAt && (
        <p className="font-mono text-[12px] text-fg-muted">
          {t('decidedLine', { date: formatStamp(r.decidedAt) })}
        </p>
      )}
      {r.decisionReason && (
        <blockquote className="mt-[10px] border-l-2 border-border pl-[10px] text-text-sm text-fg">
          {r.decisionReason}
        </blockquote>
      )}
      {r.allocations.length > 0 && (
        <>
          <p className="mb-[6px] mt-[14px] text-text-sm font-medium text-fg">{t('children')}</p>
          <ul className="flex flex-col gap-[6px]">
            {r.allocations.map((a) => (
              <li key={a.childLotId} className="flex flex-wrap items-center gap-[10px]">
                <SpecimenChip
                  code={a.childLotCode ?? '—'}
                  href={a.childLotCode ? `/app/lots/${encodeURIComponent(a.childLotCode)}` : null}
                />
                <span className="text-text-sm text-fg">{tDisp(a.kind)}</span>
                <span className="tnum ml-auto font-mono text-[12px] text-fg">
                  {formatKg(a.qtyG)}
                </span>
              </li>
            ))}
          </ul>
        </>
      )}
      {d.lot.code && (
        <Button variant="secondary" size="sm" className="mt-[14px]" asChild>
          <Link href={`/app/lots/${encodeURIComponent(d.lot.code)}`}>
            {t('openLot', { code: d.lot.code })}
          </Link>
        </Button>
      )}
    </Card>
  );
}
