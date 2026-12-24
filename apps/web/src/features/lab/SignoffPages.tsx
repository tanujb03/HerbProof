'use client';

// Sign-off (screen 18). Queue `/app/lab/signoff`: result sets waiting for a signatory (orders in
// SUBMITTED). Review `/app/lab/signoff/[code]`: header with the submitter line; actions "Return to
// technician" (reason ≥ 10) and "Sign result set" (RESERVED: a human-only command; the Copilot can
// only open this screen). The lime "Two keys" banner explains separation of duties; when the viewer
// submitted the set, Sign is disabled with the spec's tooltip (E_SOD_SIGNER_IS_SUBMITTER, enforced
// by the API too). Left: SpecEvalTable with the overall verdict; right: the amendment diff
// v(n−1) vs v(n). The sign dialog needs the checkbox "I reviewed every parameter and the attached
// CoA." After signing (server confirmed), MI-33: the signature line draws, then the SIGNED stamp
// lands in the header. A set that was already signed shows both at rest (never animated on load).
// No press-and-hold (decided 24 Dec): the dialog with its required checkbox is the gate.
import { KeyRound } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';

import { DataTable } from '@/components/domain/DataTable';
import { Notice } from '@/components/domain/Notice';
import { SpecEvalTable } from '@/components/domain/SpecEvalTable';
import { SpecimenChip } from '@/components/domain/SpecimenChip';
import { ErrorMessage } from '@/components/motion/ShakeOnError';
import { SignatureStroke, VerdictStamp } from '@/components/motion/VerdictStamp';
import { PageHeader } from '@/components/shell/PageHeader';
import { useActiveMembership } from '@/components/shell/useActiveMembership';
import { EmptyState } from '@/components/states/EmptyState';
import { QueryBoundary } from '@/components/states/QueryBoundary';
import { CardSkeleton, TableSkeleton } from '@/components/states/Skeletons';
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
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { useApiInfinite, useApiQuery } from '@/lib/api/hooks';
import { useErrorText } from '@/lib/api/useErrorText';
import { formatDate, formatStamp } from '@/lib/format/date';
import { Link, useRouter } from '@/lib/i18n/navigation';
import { notify } from '@/lib/toast';
import { cn } from '@/lib/utils';

import { useLabCommand, useTestOrder } from './hooks';
import { panelLabel } from './LabOrdersPage';
import { ReasonDialog } from './ReasonDialog';
import { diffResults, signState } from './results';

import type { TestOrderDTO } from '@herbproof/shared';
import type { ColumnDef } from '@tanstack/react-table';

const reviewHref = (o: Pick<TestOrderDTO, 'code'>) =>
  `/app/lab/signoff/${encodeURIComponent(o.code)}`;

export function SignoffQueuePage() {
  const t = useTranslations('lab.signoff');
  const tShell = useTranslations('shell');
  const tTable = useTranslations('dataTable');
  const router = useRouter();
  const { ready } = useActiveMembership();
  const q = useApiInfinite(
    'testOrder.list',
    { side: 'LAB', tab: 'submitted', limit: 25 },
    { enabled: ready },
  );
  const rows = q.items as TestOrderDTO[];
  const columns: ColumnDef<TestOrderDTO>[] = [
    {
      id: 'code',
      meta: { width: '170px' },
      header: () => t('queue.order'),
      cell: ({ row }) => <span className="font-mono text-[12px] text-fg">{row.original.code}</span>,
    },
    {
      id: 'lot',
      meta: { width: '190px' },
      header: () => t('queue.lot'),
      cell: ({ row }) => <SpecimenChip code={row.original.lot.code ?? '—'} href={null} />,
    },
    {
      id: 'panel',
      header: () => t('queue.panel'),
      cell: ({ row }) => <span className="block truncate">{panelLabel(row.original)}</span>,
    },
    {
      id: 'version',
      meta: { width: '90px' },
      header: () => t('queue.version'),
      cell: ({ row }) => (
        <span className="font-mono text-[12px]">
          v{String(row.original.latestResultSet?.version ?? 1)}
        </span>
      ),
    },
    {
      id: 'from',
      meta: { width: '180px' },
      header: () => t('queue.from'),
      cell: ({ row }) => (
        <span className="block truncate text-fg-muted">{row.original.requestingOrg.name}</span>
      ),
    },
    {
      id: 'date',
      meta: { width: '110px', numeric: true },
      header: () => t('queue.requested'),
      cell: ({ row }) => (
        <span className="font-mono text-[11px] text-fg-muted">
          {formatDate(row.original.requestedAt)}
        </span>
      ),
    },
  ];
  return (
    <>
      <PageHeader
        kicker={tShell('kicker.inTheLab')}
        title={t('queue.title')}
        description={t('queue.description')}
      />
      <QueryBoundary
        query={q}
        skeleton={
          <TableSkeleton rows={5} widths={['170px', '190px', '30%', '90px', '180px', '110px']} />
        }
      >
        {rows.length === 0 ? (
          <EmptyState sketch="empty-leaf" title={t('queue.empty')} />
        ) : (
          <>
            <DataTable
              className="max-md:hidden"
              caption={t('queue.title')}
              data={rows}
              columns={columns}
              getRowId={(x) => x.id}
              onRowClick={(x) => {
                router.push(reviewHref(x));
              }}
              hasMore={q.hasNextPage}
              onLoadMore={() => void q.fetchNextPage()}
              loadingMore={q.isFetchingNextPage}
            />
            <ul className="flex flex-col gap-[8px] md:hidden">
              {rows.map((o) => (
                <li key={o.id}>
                  <Link
                    href={reviewHref(o)}
                    className="flex flex-col gap-[6px] rounded-md border border-border bg-bg-card p-[12px]"
                  >
                    <span className="flex items-center justify-between gap-[8px]">
                      <span className="font-mono text-[12px] text-fg">{o.code}</span>
                      <span className="font-mono text-[11px] text-fg-muted">
                        v{String(o.latestResultSet?.version ?? 1)}
                      </span>
                    </span>
                    <SpecimenChip code={o.lot.code ?? '—'} href={null} />
                    <span className="truncate text-text-xs text-fg-muted">
                      {panelLabel(o)} · {o.requestingOrg.name}
                    </span>
                  </Link>
                </li>
              ))}
              {q.hasNextPage && (
                <Button
                  variant="secondary"
                  loading={q.isFetchingNextPage}
                  onClick={() => void q.fetchNextPage()}
                >
                  {tTable('loadMore')}
                </Button>
              )}
            </ul>
          </>
        )}
      </QueryBoundary>
    </>
  );
}

export function SignoffReviewPage({ code }: { code: string }) {
  const order = useTestOrder({ code: decodeURIComponent(code) });
  return (
    <QueryBoundary query={order} skeleton={<CardSkeleton lines={6} />}>
      {order.data && <Review order={order.data} />}
    </QueryBoundary>
  );
}

function Review({ order }: { order: TestOrderDTO }) {
  const t = useTranslations('lab.signoff');
  const tShell = useTranslations('shell');
  const tResults = useTranslations('lab.results');
  const tStatus = useTranslations('status');
  const errorText = useErrorText();
  const router = useRouter();
  const { membership } = useActiveMembership();
  const me = useApiQuery('me', {});
  const members = useApiQuery('org.members', {});
  const rs = useApiQuery('resultSet.get', { testOrderId: order.id }, { retry: false });
  const set = rs.data;
  const prev = useApiQuery(
    'resultSet.get',
    { testOrderId: order.id, version: (set?.version ?? 2) - 1 },
    { enabled: set !== undefined && set.version > 1, retry: false },
  );
  const evaluation = useApiQuery(
    'resultSet.evaluate',
    { resultSetId: set?.id ?? '' },
    { enabled: set !== undefined },
  );
  const [signOpen, setSignOpen] = useState(false);
  const [reviewed, setReviewed] = useState(false);
  const [returnOpen, setReturnOpen] = useState(false);
  const [signError, setSignError] = useState<string | null>(null);
  const [signedAt, setSignedAt] = useState<string | null>(null);
  const sign = useLabCommand('resultSet.sign');
  const ret = useLabCommand('resultSet.return');
  const amend = useLabCommand('resultSet.startAmendment');
  const [amendOpen, setAmendOpen] = useState(false);

  const submitterId = set?.lab?.submittedBy ?? null;
  const submitter =
    (members.data?.items ?? []).find((m) => m.userId === submitterId)?.name ?? t('someone');
  const { pending, isSignatory, isSubmitter, canSign } = signState({
    status: set?.status ?? null,
    submittedBy: submitterId,
    meId: me.data?.user.id ?? null,
    roles: membership?.roles ?? [],
  });

  const doSign = async () => {
    if (!set) return;
    setSignError(null);
    try {
      await sign.mutateAsync({ resultSetId: set.id, expectedRowVersion: set.rowVersion });
      setSignOpen(false);
      setSignedAt(new Date().toISOString());
      notify.success(t('signed'));
    } catch (e) {
      setSignError(errorText(e).text);
    }
  };

  const signButton = (
    <Button
      icon={<KeyRound aria-hidden />}
      disabled={!canSign}
      onClick={() => {
        setReviewed(false);
        setSignOpen(true);
      }}
    >
      {t('sign')}
    </Button>
  );

  return (
    <>
      <PageHeader
        kicker={tShell('kicker.inTheLab')}
        title={set ? t('reviewTitle', { v: String(set.version) }) : t('title')}
        stamp={
          signedAt || set?.status === 'SIGNED' ? (
            <VerdictStamp
              verdict="SIGNED"
              label={tStatus('result.SIGNED')}
              play={signedAt !== null}
            />
          ) : undefined
        }
        description={
          set?.submittedAt
            ? t('headerLine', {
                code: order.code,
                lot: order.lot.code ?? '—',
                name: submitter,
                date: formatStamp(set.submittedAt),
              })
            : `${order.code} · ${order.lot.code ?? '—'}`
        }
        actions={
          set?.status === 'SIGNED' && isSignatory && !signedAt ? (
            <Button
              variant="secondary"
              onClick={() => {
                setAmendOpen(true);
              }}
            >
              {tResults('amend')}
            </Button>
          ) : pending && isSignatory ? (
            <>
              <Button
                variant="secondary"
                onClick={() => {
                  setReturnOpen(true);
                }}
              >
                {t('return')}
              </Button>
              {isSubmitter ? (
                <Tooltip>
                  <TooltipTrigger asChild>
                    {/* A disabled button gets no pointer events: the wrapper carries the tooltip. */}
                    <span tabIndex={0} aria-describedby="sod-tip">
                      {signButton}
                    </span>
                  </TooltipTrigger>
                  <TooltipContent id="sod-tip">{t('sodTooltip')}</TooltipContent>
                </Tooltip>
              ) : (
                signButton
              )}
            </>
          ) : undefined
        }
      />

      <QueryBoundary query={rs} skeleton={<CardSkeleton lines={6} />}>
        {set && (
          <div className="flex flex-col gap-[16px]">
            {pending && (
              <Notice tone="ok" title={t('twoKeys')}>
                {isSubmitter ? t('twoKeysSubmitter') : t('twoKeysBody')}
              </Notice>
            )}
            {!pending && (
              <Notice tone="info" title={t('notPending', { status: set.status.toLowerCase() })}>
                <Link
                  href={`/app/lab/orders/${encodeURIComponent(order.code)}`}
                  className="underline"
                >
                  {t('openResults')}
                </Link>
              </Notice>
            )}
            {(signedAt ?? set.signedAt) && (
              <Card aria-label={t('signature')} className="flex items-center gap-[16px]">
                <SignatureStroke play={signedAt !== null} className="text-fg" />
                <p className="text-text-sm text-fg">
                  {t('signedLine', {
                    name: set.signedByName ?? me.data?.user.name ?? '',
                    date: formatStamp(signedAt ?? set.signedAt ?? ''),
                  })}
                </p>
              </Card>
            )}
            <div className={cn('grid gap-[16px]', set.version > 1 && 'xl:grid-cols-[3fr_2fr]')}>
              {/* SpecEvalTable is its own bordered box (one card level). */}
              <section aria-label={t('evaluation')} className="min-w-0">
                <h2 className="mb-[10px] text-text-lg font-semibold text-fg">{t('evaluation')}</h2>
                {evaluation.data ? (
                  <SpecEvalTable evaluation={evaluation.data} />
                ) : (
                  <CardSkeleton lines={4} />
                )}
              </section>
              {set.version > 1 ? (
                <Card className="min-w-0">
                  <CardHeader
                    title={
                      set.version > 1
                        ? t('diffTitle', { a: String(set.version - 1), b: String(set.version) })
                        : t('diffNone')
                    }
                  />
                  {set.version > 1 && prev.data ? (
                    <>
                      <table className="w-full text-text-sm">
                        <thead>
                          <tr className="border-b border-divider text-left font-mono text-[10px] uppercase tracking-[0.08em] text-fg-muted">
                            <th className="py-[8px] font-normal">{t('diffParameter')}</th>
                            <th className="py-[8px] text-right font-normal">
                              v{String(set.version - 1)}
                            </th>
                            <th className="py-[8px] text-right font-normal">
                              v{String(set.version)}
                            </th>
                            <th className="w-[72px]" />
                          </tr>
                        </thead>
                        <tbody>
                          {diffResults(
                            order.spec.parameters,
                            prev.data.results,
                            set.results,
                            tResults('notTestedYes'),
                          ).map((d) => (
                            <tr key={d.id} className="border-b border-divider last:border-b-0">
                              <td className="py-[6px] pr-[8px]">{d.name}</td>
                              <td className="whitespace-nowrap py-[6px] pl-[12px] text-right font-mono text-[12px] text-fg-muted">
                                {d.before}
                              </td>
                              <td
                                className={cn(
                                  'whitespace-nowrap py-[6px] pl-[12px] pr-[4px] text-right font-mono text-[12px] text-fg',
                                  d.changed && 'bg-ok-bg',
                                )}
                              >
                                {d.after}
                              </td>
                              <td className="py-[6px] pl-[8px] text-right">
                                {d.changed && (
                                  <span className="font-mono text-[10px] uppercase text-ok-fg">
                                    {t('changed')}
                                  </span>
                                )}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                      <p className="mt-[10px] text-text-xs text-fg-muted">
                        {t('diffNote', { a: String(set.version - 1) })}
                      </p>
                    </>
                  ) : (
                    <p className="text-text-sm text-fg-muted">{t('diffFirst')}</p>
                  )}
                  {set.amendmentReason && (
                    <p className="mt-[10px] text-text-sm text-fg">
                      <span className="text-fg-muted">{t('amendmentReason')}: </span>
                      {set.amendmentReason}
                    </p>
                  )}
                </Card>
              ) : (
                <p className="text-text-sm text-fg-muted">
                  <span className="font-medium text-fg">{t('diffNone')}: </span>
                  {t('diffFirst')}
                </p>
              )}
            </div>
          </div>
        )}
      </QueryBoundary>

      <Dialog open={signOpen} onOpenChange={setSignOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t('dialog.title')}</DialogTitle>
            <DialogDescription>
              {t('dialog.body', { v: String(set?.version ?? 1), code: order.code })}
            </DialogDescription>
          </DialogHeader>
          <label className="flex items-start gap-[10px] text-text-sm text-fg">
            <Checkbox
              checked={reviewed}
              onCheckedChange={(c) => {
                setReviewed(c === true);
              }}
            />
            {t('dialog.statement')}
          </label>
          <ErrorMessage>{signError}</ErrorMessage>
          <DialogFooter>
            <Button
              variant="secondary"
              onClick={() => {
                setSignOpen(false);
              }}
            >
              {t('dialog.cancel')}
            </Button>
            <Button disabled={!reviewed} loading={sign.isPending} onClick={() => void doSign()}>
              {t('dialog.confirm')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ReasonDialog
        open={amendOpen}
        onOpenChange={setAmendOpen}
        title={tResults('amendTitle')}
        description={tResults('amendBody')}
        label={tResults('amendReason')}
        hint={tResults('amendHint')}
        confirm={tResults('amendConfirm')}
        pending={amend.isPending}
        onConfirm={async (reason) => {
          await amend.mutateAsync({ testOrderId: order.id, reason });
          setAmendOpen(false);
          notify.success(tResults('amendStartedLab'));
        }}
      />
      <ReasonDialog
        open={returnOpen}
        onOpenChange={setReturnOpen}
        title={t('returnDialog.title')}
        description={t('returnDialog.body')}
        label={t('returnDialog.reason')}
        hint={tResults('amendHint')}
        confirm={t('returnDialog.confirm')}
        pending={ret.isPending}
        onConfirm={async (reason) => {
          if (!set) return;
          await ret.mutateAsync({ resultSetId: set.id, reason });
          setReturnOpen(false);
          notify.success(t('returned'));
          router.push('/app/lab/signoff');
        }}
      />
    </>
  );
}
