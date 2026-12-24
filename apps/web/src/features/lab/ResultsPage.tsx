'use client';

// Results entry (screen 17, `/app/lab/orders/[code]`). The grid is built from the order's pinned
// spec parameters (never hard-coded): Parameter + code · Limit · Result (mono, right-aligned,
// accepts "<0.2" for below the LOQ) · Unit · Method · Not tested (+ reason) · Live verdict
// (`resultSet.evaluate` on the draft, 300 ms after typing stops). Autosave (DRAFT tier) 800 ms after
// the last change, single-flight, with the row version; version switcher; CoA upload; the "Before
// you submit" card (missing required parameters, the separation-of-duties line). Submitting with
// MISSING parameters asks first. Signed results can be amended (a reason, a new version).
// Anyone who is not the lab's technician on an open version sees the results read-only.
import { useQueryClient } from '@tanstack/react-query';
import { FileText, NotebookPen } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { v7 as uuidv7 } from 'uuid';

import { EvidenceBadge } from '@/components/domain/EvidenceBadge';
import { FileDrop } from '@/components/domain/FileDrop';
import { Notice } from '@/components/domain/Notice';
import { SpecBand } from '@/components/domain/SpecBand';
import { StatusBadge } from '@/components/domain/StatusBadge';
import { DrawTick } from '@/components/motion/DrawTick';
import { SaveReadout, type SaveState } from '@/components/motion/SaveReadout';
import { SettleFlip } from '@/components/motion/Settle';
import { ErrorMessage, ShakeOnError } from '@/components/motion/ShakeOnError';
import { PageHeader } from '@/components/shell/PageHeader';
import { useActiveMembership } from '@/components/shell/useActiveMembership';
import { QueryBoundary } from '@/components/states/QueryBoundary';
import { CardSkeleton } from '@/components/states/Skeletons';
import { Button } from '@/components/ui/button';
import { Card, CardHeader } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { checkFile, uploadEvidence } from '@/features/evidence/upload';
import { ApiError, apiCommand } from '@/lib/api/client';
import { useApiQuery } from '@/lib/api/hooks';
import { keyOf } from '@/lib/api/queryKeys';
import { useErrorText } from '@/lib/api/useErrorText';
import { commandBus } from '@/lib/commandBus';
import { formatClock } from '@/lib/format/date';
import { Link } from '@/lib/i18n/navigation';
import { notify } from '@/lib/toast';
import { cn } from '@/lib/utils';

import { labInvalidations, useLabCommand, useTestOrder } from './hooks';
import { ReasonDialog } from './ReasonDialog';
import {
  emptyRow,
  limitLabel,
  missingRequired,
  parseResult,
  rowFromResult,
  toDraft,
  type DraftResult,
  type RowState,
} from './results';

import type { EvaluationDTO, ResultSetDTO, TestOrderDTO } from '@herbproof/shared';

const AUTOSAVE_MS = 800;
const EVAL_MS = 300;
type Verdict = EvaluationDTO['rows'][number]['verdict'];

function useDebounced<T>(value: T, ms: number): T {
  const [v, setV] = useState(value);
  useEffect(() => {
    const id = setTimeout(() => {
      setV(value);
    }, ms);
    return () => {
      clearTimeout(id);
    };
  }, [value, ms]);
  return v;
}

export function ResultsPage({ code }: { code: string }) {
  const order = useTestOrder({ code: decodeURIComponent(code) });
  return (
    <QueryBoundary query={order} skeleton={<CardSkeleton lines={6} />}>
      {order.data && <ResultsScreen order={order.data} />}
    </QueryBoundary>
  );
}

function ResultsScreen({ order }: { order: TestOrderDTO }) {
  const t = useTranslations('lab.results');
  const tShell = useTranslations('shell');
  const { membership } = useActiveMembership();
  const roles = membership?.roles ?? [];
  const isLab = order.side === 'LAB';
  const latest = order.latestResultSet;
  const [version, setVersion] = useState<number | null>(null);
  const shown = version ?? latest?.version ?? null;
  const rs = useApiQuery(
    'resultSet.get',
    // Only a version the user picked goes in the key: when the first autosave creates v1, the
    // query refetches in place and the editor stays mounted (it keeps its own row version).
    { testOrderId: order.id, ...(version !== null && { version }) },
    { enabled: latest !== null, retry: false, placeholderData: (prev) => prev },
  );
  const viewingLatest = shown === null || shown === latest?.version;
  const openStatus = latest === null || latest.status === 'DRAFT' || latest.status === 'RETURNED';
  // Same as resultSet.saveDraft: an accepted order, or a submitted/signed one with an amendment
  // (or returned) version open.
  const orderOpen = ['ACCEPTED', 'IN_PROGRESS', 'SUBMITTED', 'SIGNED'].includes(order.status);
  const editable = isLab && roles.includes('LAB_TECH') && orderOpen && openStatus && viewingLatest;
  const ready = latest === null || rs.data !== undefined || rs.isError;

  return (
    <>
      <PageHeader
        kicker={tShell('kicker.inTheLab')}
        title={t('title')}
        description={`${order.code} · ${order.lot.code ?? '—'} · ${order.requestingOrg.name} — ${t(
          'pinned',
          { version: String(order.spec.version) },
        )}`}
        actions={
          latest && latest.version > 1 ? (
            <Select
              value={String(shown ?? latest.version)}
              onValueChange={(v) => {
                setVersion(Number(v));
              }}
            >
              <SelectTrigger
                aria-label={t('versionLabel')}
                className="w-[150px] font-mono text-[12px]"
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {Array.from({ length: latest.version }, (_, i) => latest.version - i).map((v) => (
                  <SelectItem key={v} value={String(v)}>
                    {v === latest.version
                      ? t('versionLatest', { v: String(v), status: latest.status.toLowerCase() })
                      : t('versionOld', { v: String(v) })}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          ) : undefined
        }
      />
      {!ready ? (
        <CardSkeleton lines={6} />
      ) : (
        <ResultsEditor
          key={`${order.id}:${String(version ?? 'latest')}:${editable ? 'e' : 'r'}`}
          order={order}
          set={rs.data ?? null}
          editable={editable}
          canAmend={
            // resultSet.startAmendment is LAB_SIGNATORY (SDD §12.4); the technician edits the draft.
            isLab && roles.includes('LAB_SIGNATORY') && viewingLatest && latest?.status === 'SIGNED'
          }
          signoffHref={
            isLab && roles.includes('LAB_SIGNATORY') && latest?.status === 'SUBMITTED'
              ? `/app/lab/signoff/${encodeURIComponent(order.code)}`
              : null
          }
        />
      )}
    </>
  );
}

function ResultsEditor({
  order,
  set,
  editable,
  canAmend,
  signoffHref,
}: {
  order: TestOrderDTO;
  set: ResultSetDTO | null;
  editable: boolean;
  canAmend: boolean;
  signoffHref: string | null;
}) {
  const t = useTranslations('lab.results');
  const tVerdict = useTranslations('status.verdict');
  const errorText = useErrorText();
  const qc = useQueryClient();
  const params = order.spec.parameters;
  const [rows, setRows] = useState<Record<string, RowState>>(() =>
    Object.fromEntries(
      params.map((p) => {
        const r = set?.results.find((x) => x.parameterId === p.id);
        return [p.id, r ? rowFromResult(r) : emptyRow(p)];
      }),
    ),
  );
  const draft = useMemo(() => toDraft(params, rows), [params, rows]);
  const draftKey = JSON.stringify(draft);
  const debouncedDraft = useDebounced(draftKey, EVAL_MS);
  // An empty draft would be dropped from the GET query (and evaluate the saved set instead), so
  // there is nothing to evaluate until the first result is typed.
  const liveDraft = JSON.parse(debouncedDraft) as DraftResult[];
  const evaluation = useApiQuery(
    'resultSet.evaluate',
    editable ? { testOrderId: order.id, draft: liveDraft } : { resultSetId: set?.id ?? '' },
    {
      enabled: editable ? liveDraft.length > 0 : set !== null,
      placeholderData: (prev) => prev,
    },
  );
  const verdictOf = (code: string): Verdict | null =>
    evaluation.data?.rows.find((r) => r.code === code)?.verdict ?? null;
  const missing = missingRequired(params, rows);

  // ── Autosave (DRAFT tier): 800 ms after the last change, one save at a time. ──
  const [save, setSave] = useState<SaveState>('idle');
  const [savedAt, setSavedAt] = useState<string | null>(null);
  const rowVersion = useRef<number | undefined>(set?.rowVersion);
  const setId = useRef<string | null>(set?.id ?? null);
  // One key per payload attempt: reused on a retry of the same draft, rotated after a success.
  const idemKey = useRef(uuidv7());
  const inFlight = useRef<Promise<void> | null>(null);
  const dirty = useRef(false);
  const lastSaved = useRef(draftKey);
  const latestDraft = useRef(draftKey);
  useEffect(() => {
    latestDraft.current = draftKey;
  }, [draftKey]);
  const [saveError, setSaveError] = useState<string | null>(null);

  // Read through a function: the loop clears the flag, then a concurrent call may set it again.
  const stillDirty = () => dirty.current;
  /** Save the newest draft; while a save runs, later calls wait and one more save follows. */
  const saveNow = useCallback((): Promise<void> => {
    if (!editable) return Promise.resolve();
    if (inFlight.current) {
      dirty.current = true;
      return inFlight.current;
    }
    const run = (async () => {
      do {
        dirty.current = false;
        const payload = latestDraft.current;
        if (payload === lastSaved.current && setId.current) break;
        setSave('saving');
        try {
          const res = await apiCommand(
            'resultSet.saveDraft',
            {
              testOrderId: order.id,
              ...(rowVersion.current !== undefined && { expectedRowVersion: rowVersion.current }),
              results: JSON.parse(payload) as DraftResult[],
            },
            { idempotencyKey: idemKey.current },
          );
          commandBus.emit({ name: 'resultSet.saveDraft', receipt: res.receipt });
          idemKey.current = uuidv7();
          rowVersion.current = res.data.rowVersion;
          setId.current = res.data.id;
          lastSaved.current = payload;
          setSavedAt(formatClock(new Date().toISOString()));
          setSave('saved');
          setSaveError(null);
          // The order moves ACCEPTED → IN_PROGRESS on the first save; keep the queue in step.
          void qc.invalidateQueries({ queryKey: keyOf('testOrder.get', { code: order.code }) });
          void qc.invalidateQueries({ queryKey: ['testOrder.list'] });
          void qc.invalidateQueries({ queryKey: ['testOrder.summary'] });
        } catch (e) {
          setSave('error');
          setSaveError(errorText(e).text);
          if (e instanceof ApiError && e.code === 'E_IDEMPOTENCY_MISMATCH')
            idemKey.current = uuidv7();
          break;
        }
      } while (stillDirty());
    })().finally(() => {
      inFlight.current = null;
    });
    inFlight.current = run;
    return run;
  }, [editable, errorText, order.code, order.id, qc]);

  useEffect(() => {
    if (!editable || draftKey === lastSaved.current) return;
    const id = setTimeout(() => void saveNow(), AUTOSAVE_MS);
    return () => {
      clearTimeout(id);
    };
  }, [draftKey, editable, saveNow]);

  const setRow = (id: string, patch: Partial<RowState>) => {
    setRows((cur) => ({ ...cur, [id]: { ...(cur[id] ?? emptyRow({ method: '' })), ...patch } }));
  };

  // ── CoA ──
  const evidence = useApiQuery('evidence.list', { linkedType: 'TEST_ORDER', linkedId: order.id });
  const coa = (evidence.data?.items ?? []).find(
    (e) => !e.superseded && e.mime === 'application/pdf',
  );
  const [uploading, setUploading] = useState(false);
  const [coaProblem, setCoaProblem] = useState<string | null>(null);
  const tLots = useTranslations('lots.create');
  const uploadCoa = async (files: File[]) => {
    const f = files[0];
    if (!f) return;
    const p = checkFile(f);
    if (p || f.type !== 'application/pdf') {
      setCoaProblem(p === 'tooLarge' ? tLots('fileTooLarge', { name: f.name }) : t('coaPdf'));
      return;
    }
    setCoaProblem(null);
    setUploading(true);
    try {
      await uploadEvidence(
        f,
        coa ? { supersedesId: coa.id } : { linkedType: 'TEST_ORDER', linkedId: order.id },
      );
      await evidence.refetch();
    } catch (e) {
      setCoaProblem(errorText(e).text);
    } finally {
      setUploading(false);
    }
  };

  // ── Submit ──
  const submit = useLabCommand('resultSet.submit');
  const [confirmMissing, setConfirmMissing] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const doSubmit = async () => {
    setSubmitError(null);
    await saveNow();
    // Never submit something other than what is on screen: the last save must hold this draft.
    if (lastSaved.current !== latestDraft.current) {
      setSubmitError(t('saveBeforeSubmit'));
      return;
    }
    if (!setId.current || rowVersion.current === undefined || !coa) return;
    try {
      await submit.mutateAsync({
        resultSetId: setId.current,
        expectedRowVersion: rowVersion.current,
        coaEvidenceId: coa.id,
      });
      setConfirmMissing(false);
      notify.success(t('submitted'));
    } catch (e) {
      setSubmitError(errorText(e).text);
    }
  };
  const canSubmit = editable && draft.length > 0 && coa !== undefined && !uploading;

  // ── Amendment ──
  const amend = useLabCommand('resultSet.startAmendment');
  const [amendOpen, setAmendOpen] = useState(false);

  // Overall verdict chip flips when it changes (MI-17 style rotateX).
  const overall = evaluation.data?.overall ?? null;
  const [flip, setFlip] = useState(0);
  const prevOverall = useRef(overall);
  useEffect(() => {
    if (prevOverall.current !== null && overall !== null && prevOverall.current !== overall)
      setFlip((n) => n + 1);
    prevOverall.current = overall;
  }, [overall]);

  return (
    <div className="flex flex-col gap-[16px]">
      {set?.status === 'RETURNED' && set.lab?.returnReason && (
        <Notice tone="warn" title={t('returned')}>
          {set.lab.returnReason}
        </Notice>
      )}
      {order.status === 'REQUESTED' && order.side === 'LAB' && (
        <Notice tone="info" title={t('acceptFirst')}>
          <Link href="/app/lab/orders?tab=new" className="underline">
            {t('toQueue')}
          </Link>
        </Notice>
      )}

      <Card className="overflow-hidden p-0 sm:p-0">
        <div
          className={cn(
            'flex flex-wrap items-center justify-between gap-[12px] border-b border-divider px-[16px] py-[12px]',
            !set && !overall && !editable && 'hidden',
          )}
        >
          <span className="flex items-center gap-[10px]">
            {set && <StatusBadge kind="result" value={set.status} />}
            {overall && (
              <SettleFlip play={flip}>
                <StatusBadge kind="verdict" value={overall} />
              </SettleFlip>
            )}
          </span>
          {editable && (
            <SaveReadout
              state={save}
              savingLabel={t('saving')}
              savedLabel={t('saved', { time: savedAt ?? '' })}
              failedLabel={t('saveFailed')}
              onRetry={() => void saveNow()}
            />
          )}
        </div>
        {/* ≥ 768: a grid. Phones: each parameter becomes a stacked card (same controls, CSS only). */}
        <div className="md:overflow-x-auto">
          <table className="w-full border-collapse text-text-sm max-md:block md:min-w-[880px]">
            <caption className="sr-only">{t('title')}</caption>
            <thead className="max-md:hidden">
              <tr className="border-b border-divider text-left font-mono text-[10px] uppercase tracking-[0.08em] text-fg-muted">
                <th className="px-[16px] py-[10px] font-normal">{t('columns.parameter')}</th>
                <th className="px-[8px] py-[10px] font-normal">{t('columns.limit')}</th>
                <th className="w-[150px] px-[8px] py-[10px] text-right font-normal">
                  {t('columns.result')}
                </th>
                <th className="w-[64px] px-[8px] py-[10px] font-normal">{t('columns.unit')}</th>
                <th className="w-[150px] px-[8px] py-[10px] font-normal">{t('columns.method')}</th>
                <th className="w-[110px] px-[8px] py-[10px] font-normal">
                  {t('columns.notTested')}
                </th>
                <th className="w-[160px] px-[16px] py-[10px] font-normal">
                  {t('columns.verdict')}
                </th>
              </tr>
            </thead>
            <tbody className="max-md:block">
              {params.map((p) => {
                const r = rows[p.id] ?? emptyRow(p);
                const verdict = verdictOf(p.code);
                const parsed = parseResult(r.text);
                const num = parsed.kind === 'number' ? Number(parsed.valueNum) : null;
                const bad = verdict === 'NON_CONFORMING';
                return (
                  <tr
                    key={p.id}
                    data-verdict={verdict ?? undefined}
                    className={cn(
                      'border-b border-divider last:border-b-0 max-md:grid max-md:grid-cols-2 max-md:gap-x-[12px] max-md:gap-y-[8px] max-md:px-[16px] max-md:py-[12px]',
                      bad && 'bg-inv-bg shadow-[inset_3px_0_0_var(--color-saffron)]',
                      verdict === 'MISSING' && 'shadow-[inset_3px_0_0_var(--color-resin)]',
                    )}
                  >
                    <td className="px-[16px] py-[8px] max-md:col-span-2 max-md:p-0">
                      <span className="block font-medium text-fg">{p.name}</span>
                      <span className="font-mono text-[10px] text-fg-muted">{p.code}</span>
                    </td>
                    <td className="px-[8px] py-[8px] font-mono text-[11px] text-fg-muted max-md:col-span-2 max-md:p-0">
                      {limitLabel(p) ?? t('reportOnly')}
                    </td>
                    <td className="px-[8px] py-[8px] max-md:col-span-2 max-md:p-0">
                      {editable ? (
                        <ShakeOnError error={bad ? `bad-${r.text}` : null}>
                          <Input
                            aria-label={t('resultFor', { name: p.name })}
                            title={t('loqHint')}
                            disabled={r.notTested}
                            value={r.text}
                            onChange={(e) => {
                              setRow(p.id, { text: e.target.value });
                            }}
                            className="h-[32px] text-right font-mono text-[12px] tnum"
                          />
                        </ShakeOnError>
                      ) : (
                        <span className="block text-right font-mono text-[12px] text-fg tnum">
                          {r.notTested ? '—' : r.text || '—'}
                        </span>
                      )}
                      {num !== null && (
                        <SpecBand className="mt-[6px]" spec={p} value={num} out={bad} />
                      )}
                    </td>
                    <td className="px-[8px] py-[8px] font-mono text-[11px] text-fg-muted max-md:hidden">
                      {p.unit}
                    </td>
                    <td className="px-[8px] py-[8px] max-md:p-0">
                      {editable ? (
                        <Input
                          aria-label={t('methodFor', { name: p.name })}
                          value={r.method}
                          maxLength={120}
                          onChange={(e) => {
                            setRow(p.id, { method: e.target.value });
                          }}
                          className="h-[32px] text-[12px]"
                        />
                      ) : (
                        <span className="text-[12px] text-fg-muted">{r.method}</span>
                      )}
                    </td>
                    <td className="px-[8px] py-[8px] max-md:flex max-md:items-center max-md:p-0">
                      <NotTested
                        name={p.name}
                        row={r}
                        editable={editable}
                        onChange={(patch) => {
                          setRow(p.id, patch);
                        }}
                      />
                    </td>
                    <td className="px-[16px] py-[8px] max-md:col-span-2 max-md:p-0">
                      {verdict ? (
                        <span className="inline-flex items-center gap-[6px]">
                          <StatusBadge kind="verdict" value={verdict} />
                          {verdict === 'CONFORMING' && (
                            <span className="text-ok-fg">
                              <DrawTick />
                            </span>
                          )}
                        </span>
                      ) : (
                        <span className="text-fg-muted">—</span>
                      )}
                      <span className="sr-only">{verdict ? tVerdict(verdict) : ''}</span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>
      <ErrorMessage>{saveError}</ErrorMessage>

      <div className="grid gap-[16px] lg:grid-cols-2">
        <Card>
          <CardHeader title={t('coa')} />
          {coa ? (
            <div className="mb-[10px] flex items-center justify-between gap-[10px] border-y border-divider py-[8px]">
              <span className="flex min-w-0 items-center gap-[8px]">
                <FileText aria-hidden className="size-[16px] shrink-0 text-fg-muted" />
                <span className="truncate font-mono text-[12px] text-fg">{coa.fileName}</span>
                <span className="font-mono text-[11px] text-fg-muted">
                  {Math.max(1, Math.round(coa.sizeBytes / 1024))} KB
                </span>
              </span>
              <EvidenceBadge kind="DECLARED" />
            </div>
          ) : null}
          {editable && (
            <FileDrop
              label={uploading ? t('uploading') : coa ? t('coaReplace') : t('coaDrop')}
              hint={t('coaHint')}
              accept="application/pdf"
              disabled={uploading}
              onFiles={(fs) => void uploadCoa(fs)}
            />
          )}
          {coaProblem && (
            <p role="alert" className="mt-[6px] text-text-xs text-bad-fg">
              {coaProblem}
            </p>
          )}
        </Card>
        <Card>
          <CardHeader title={t('beforeSubmit')} />
          {missing.length > 0 ? (
            <p className="text-text-sm text-fg">
              {t('missing', { count: missing.length, n: String(missing.length) })}{' '}
              {t('missingEffect')}
            </p>
          ) : (
            <p className="text-text-sm text-fg">{t('allEntered')}</p>
          )}
          {missing.length > 0 && (
            <p className="mt-[6px] font-mono text-[11px] text-fg-muted">
              {missing.map((p) => p.code).join(' · ')}
            </p>
          )}
          {!coa && editable && <p className="mt-[8px] text-text-sm text-warn-fg">{t('needCoa')}</p>}
          <p className="mt-[10px] flex items-start gap-[8px] text-text-sm text-fg-muted">
            <NotebookPen aria-hidden className="mt-[2px] size-[14px] shrink-0" />
            {t('sod')}
          </p>
        </Card>
      </div>

      <ErrorMessage>{submitError}</ErrorMessage>
      {(editable || canAmend || signoffHref) && (
        <div className="z-[15] rounded-md border border-border bg-bg-card shadow-2 md:sticky md:bottom-[88px]">
          <div className="flex min-h-[64px] flex-wrap items-center justify-end gap-[8px] px-[16px] py-[10px]">
            {editable && (
              <>
                <Button
                  variant="secondary"
                  loading={save === 'saving'}
                  onClick={() => void saveNow()}
                >
                  {t('saveDraft')}
                </Button>
                <Button
                  disabled={!canSubmit}
                  loading={submit.isPending}
                  onClick={() => {
                    if (missing.length > 0) setConfirmMissing(true);
                    else void doSubmit();
                  }}
                >
                  {t('submit')}
                </Button>
              </>
            )}
            {canAmend && (
              <Button
                variant="secondary"
                onClick={() => {
                  setAmendOpen(true);
                }}
              >
                {t('amend')}
              </Button>
            )}
            {signoffHref && (
              <Button asChild>
                <Link href={signoffHref}>{t('toSignoff')}</Link>
              </Button>
            )}
          </div>
        </div>
      )}

      <Dialog open={confirmMissing} onOpenChange={setConfirmMissing}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t('confirmTitle')}</DialogTitle>
            <DialogDescription>
              {t('missing', { count: missing.length, n: String(missing.length) })}{' '}
              {t('missingEffect')}
            </DialogDescription>
          </DialogHeader>
          <p className="font-mono text-[12px] text-fg">{missing.map((p) => p.name).join(', ')}</p>
          <ErrorMessage>{submitError}</ErrorMessage>
          <DialogFooter>
            <Button
              variant="secondary"
              onClick={() => {
                setConfirmMissing(false);
              }}
            >
              {t('keepEditing')}
            </Button>
            <Button loading={submit.isPending} onClick={() => void doSubmit()}>
              {t('submitAnyway')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ReasonDialog
        open={amendOpen}
        onOpenChange={setAmendOpen}
        title={t('amendTitle')}
        description={t('amendBody')}
        label={t('amendReason')}
        hint={t('amendHint')}
        confirm={t('amendConfirm')}
        pending={amend.isPending}
        onConfirm={async (reason) => {
          await amend.mutateAsync({ testOrderId: order.id, reason });
          setAmendOpen(false);
          notify.success(t('amendStarted'));
          await Promise.all(
            labInvalidations['resultSet.startAmendment'].map((q) =>
              qc.invalidateQueries({ queryKey: [q] }),
            ),
          );
        }}
      />
    </div>
  );
}

/** "Not tested" checkbox; checking it asks why in a popover (the reason is required to save). */
function NotTested({
  name,
  row,
  editable,
  onChange,
}: {
  name: string;
  row: RowState;
  editable: boolean;
  onChange: (patch: Partial<RowState>) => void;
}) {
  const t = useTranslations('lab.results');
  const [open, setOpen] = useState(false);
  if (!editable)
    return row.notTested ? (
      <span className="text-text-xs text-fg-muted" title={row.remark}>
        {t('notTestedYes')}
      </span>
    ) : null;
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <label className="flex cursor-pointer items-center gap-[6px] text-text-xs text-fg-muted">
          <Checkbox
            aria-label={t('notTestedFor', { name })}
            checked={row.notTested}
            onCheckedChange={(c) => {
              const on = c === true;
              onChange({ notTested: on, ...(on && { text: '' }) });
              setOpen(on);
            }}
          />
          {row.notTested && !row.remark.trim() ? (
            <span className="text-warn-fg">{t('reasonNeeded')}</span>
          ) : (
            t('columns.notTested')
          )}
        </label>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-[280px] border border-border bg-bg-card p-[12px]">
        <label className="flex flex-col gap-[6px] text-text-sm text-fg">
          {t('notTestedReason')}
          <Input
            autoFocus
            maxLength={500}
            value={row.remark}
            onChange={(e) => {
              onChange({ remark: e.target.value });
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') setOpen(false);
            }}
          />
        </label>
      </PopoverContent>
    </Popover>
  );
}
