'use client';

// Transfer + receive (screen 14, `/app/transfers/[id]`; the segment is a transfer code or id).
// One card: code + status, a dashed route line origin → destination (drawn once, MI-23 style; the
// truck sits on it while DISPATCHED), readouts Lot · From · Dispatched. The receiver of a
// DISPATCHED transfer gets the form: Received in good condition + Damaged (QtyInput), a live
// Shortage row (warn tokens, MI-16 when it changes to a mismatch), a discrepancy note required when
// damaged or shortage > 0, evidence upload, and Cancel / "Receive" or "Receive with discrepancy".
// Rule: received + damaged ≤ dispatched. Everyone else sees the outcome read-only; the sender may
// cancel while it is in transit.
import { Truck } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useId, useState } from 'react';

import { EvidenceBadge } from '@/components/domain/EvidenceBadge';
import { FileDrop } from '@/components/domain/FileDrop';
import { FormField } from '@/components/domain/FormField';
import { kgText, parseQty } from '@/components/domain/qty';
import { QtyInput } from '@/components/domain/QtyInput';
import { ReadoutStrip } from '@/components/domain/ReadoutStrip';
import { SpecimenChip } from '@/components/domain/SpecimenChip';
import { StatusBadge } from '@/components/domain/StatusBadge';
import { NumberRoll } from '@/components/motion/NumberRoll';
import { DrawPath } from '@/components/motion/PathDraw';
import { ErrorMessage, ShakeOnError } from '@/components/motion/ShakeOnError';
import { PageHeader } from '@/components/shell/PageHeader';
import { useActiveMembership } from '@/components/shell/useActiveMembership';
import { QueryBoundary } from '@/components/states/QueryBoundary';
import { CardSkeleton } from '@/components/states/Skeletons';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Textarea } from '@/components/ui/textarea';
import { checkFile, uploadEvidence } from '@/features/evidence/upload';
import { useErrorText } from '@/lib/api/useErrorText';
import { formatStamp } from '@/lib/format/date';
import { formatKg } from '@/lib/format/qty';
import { useRouter } from '@/lib/i18n/navigation';
import { notify } from '@/lib/toast';
import { cn } from '@/lib/utils';

import { useTransfer, useTransferCommand } from './hooks';

import type { Role, TransferDTO } from '@herbproof/shared';

const CUSTODY: readonly Role[] = ['COLLECTOR', 'PROCESSOR', 'QA_MANAGER'];
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Shortage = dispatched − received − damaged, in grams (negative = more than dispatched). */
export function receiveMath(dispatchedG: bigint, goodKg: string, damagedKg: string) {
  const good = parseQty(goodKg, 'kg').grams;
  const damaged = damagedKg.trim() === '' ? 0n : parseQty(damagedKg, 'kg').grams;
  if (good === null || damaged === null) return null;
  const shortageG = dispatchedG - good - damaged;
  return { goodG: good, damagedG: damaged, shortageG, discrepancy: damaged > 0n || shortageG > 0n };
}

export function TransferPage({ id }: { id: string }) {
  const tShell = useTranslations('shell');
  const t = useTranslations('transfers');
  const ref = decodeURIComponent(id);
  const q = useTransfer(UUID.test(ref) ? { transferId: ref } : { code: ref });
  return (
    <QueryBoundary query={q} skeleton={<CardSkeleton />}>
      {q.data && (
        <>
          <PageHeader
            kicker={tShell('kicker.movement')}
            title={
              q.data.direction === 'INCOMING' && q.data.status === 'DISPATCHED'
                ? t('receive.pageTitle')
                : t('detail.title')
            }
            description={t('detail.description', {
              code: q.data.code,
              from: q.data.fromOrg.name,
              to: q.data.toOrg.name,
            })}
          />
          <TransferCard transfer={q.data} />
        </>
      )}
    </QueryBoundary>
  );
}

function RouteLine({ transfer }: { transfer: TransferDTO }) {
  const maskId = `route-${useId().replace(/:/g, '')}`;
  const moving = transfer.status === 'DISPATCHED';
  return (
    <div className="flex items-center gap-[10px] text-text-xs text-fg-muted">
      <span className="max-w-[40%] truncate">{transfer.fromOrg.name}</span>
      <span className="relative h-[20px] min-w-[60px] flex-1" aria-hidden>
        {/* The dashed line is revealed by a mask that draws origin → destination (MI-23 style). */}
        <svg className="absolute inset-0 size-full" viewBox="0 0 100 20" preserveAspectRatio="none">
          <mask id={maskId} maskUnits="userSpaceOnUse" x="0" y="0" width="100" height="20">
            <DrawPath index={0} d="M0 10 H100" stroke="white" strokeWidth={20} />
          </mask>
          <path
            d="M0 10 H100"
            mask={`url(#${maskId})`}
            className="stroke-fg-muted"
            strokeWidth={1.5}
            strokeDasharray="4 3"
            vectorEffect="non-scaling-stroke"
            fill="none"
          />
        </svg>
        <Truck
          className={cn(
            'absolute top-1/2 size-[16px] -translate-y-1/2 bg-bg-card text-fg transition-[left] duration-[500ms] reduced:transition-none',
            moving ? 'left-[calc(50%-8px)]' : 'left-[calc(100%-16px)]',
            transfer.status === 'CANCELLED' && 'left-0 opacity-40',
          )}
        />
      </span>
      <span className="max-w-[40%] truncate">{transfer.toOrg.name}</span>
    </div>
  );
}

function TransferCard({ transfer: x }: { transfer: TransferDTO }) {
  const t = useTranslations('transfers');
  const { membership } = useActiveMembership();
  const custody = (membership?.roles ?? []).some((r) => CUSTODY.includes(r));
  const canReceive = custody && x.direction === 'INCOMING' && x.status === 'DISPATCHED';
  const canCancel = custody && x.direction === 'OUTGOING' && x.status === 'DISPATCHED';

  return (
    <Card className="max-w-[720px]" aria-label={x.code}>
      <div className="mb-[14px] flex flex-wrap items-center justify-between gap-[8px]">
        <span className="font-mono text-[20px] font-medium leading-[24px] text-fg">{x.code}</span>
        <StatusBadge kind="transfer" value={x.status} />
      </div>
      <RouteLine transfer={x} />
      <ReadoutStrip
        className="my-[16px]"
        size="sm"
        items={[
          {
            key: 'lot',
            label: t('receive.readouts.lot'),
            value: <SpecimenChip code={x.lot.code ?? '—'} />,
          },
          { key: 'from', label: t('receive.readouts.from'), value: x.fromOrg.name },
          {
            key: 'dispatched',
            label: t('receive.readouts.dispatched'),
            value: kgText(BigInt(x.dispatchedG)),
            unit: 'kg',
          },
        ]}
      />
      {canReceive ? <ReceiveForm transfer={x} /> : <Outcome transfer={x} canCancel={canCancel} />}
    </Card>
  );
}

function ReceiveForm({ transfer: x }: { transfer: TransferDTO }) {
  const t = useTranslations('transfers.receive');
  const tLots = useTranslations('lots.create');
  const errorText = useErrorText();
  const router = useRouter();
  const dispatchedG = BigInt(x.dispatchedG);
  const [good, setGood] = useState(kgText(dispatchedG));
  const [damaged, setDamaged] = useState('0');
  const [note, setNote] = useState('');
  const [files, setFiles] = useState<{ id: string; name: string }[]>([]);
  const [uploading, setUploading] = useState(false);
  const [problems, setProblems] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const cmd = useTransferCommand('transfer.receive');
  const m = receiveMath(dispatchedG, good, damaged);
  const over = m !== null && m.shortageG < 0n;
  const discrepancy = m?.discrepancy ?? false;
  const noteMissing = discrepancy && note.trim() === '';
  const ready = m !== null && !over && !noteMissing && !uploading;

  const take = async (picked: File[]) => {
    const issues: string[] = [];
    for (const f of picked) {
      const p = checkFile(f);
      if (p) {
        issues.push(
          p === 'tooLarge'
            ? tLots('fileTooLarge', { name: f.name })
            : tLots('fileType', { name: f.name }),
        );
        continue;
      }
      setUploading(true);
      try {
        const ev = await uploadEvidence(f, { linkedType: 'TRANSFER', linkedId: x.id });
        setFiles((cur) => [...cur, { id: ev.id, name: f.name }]);
      } catch (e) {
        issues.push(`${f.name}: ${errorText(e).text}`);
      }
    }
    setUploading(false);
    setProblems(issues);
  };

  const receive = async () => {
    if (!m) return;
    setError(null);
    try {
      const res = await cmd.mutateAsync({
        transferId: x.id,
        receivedKg: good.trim(),
        damagedKg: damaged.trim() === '' ? '0' : damaged.trim(),
        ...(note.trim() && { conditionNote: note.trim() }),
        evidenceIds: files.map((f) => f.id),
      });
      notify.success(t('received', { code: res.data.code }));
    } catch (e) {
      setError(errorText(e).text);
    }
  };

  return (
    <div className="flex flex-col gap-[14px]">
      <div className="grid gap-[16px] sm:grid-cols-2">
        <FormField label={t('good')} required>
          {(a11y) => (
            <QtyInput
              id={a11y.id}
              aria-describedby={a11y['aria-describedby']}
              value={good}
              unitSwitch={false}
              onChange={setGood}
            />
          )}
        </FormField>
        <FormField label={t('damaged')}>
          {(a11y) => (
            <QtyInput
              id={a11y.id}
              aria-describedby={a11y['aria-describedby']}
              value={damaged}
              unitSwitch={false}
              onChange={setDamaged}
            />
          )}
        </FormField>
      </div>
      <ShakeOnError
        error={over ? 'over' : m && m.shortageG > 0n ? `short-${m.shortageG.toString()}` : null}
      >
        <div
          aria-live="polite"
          className={cn(
            'flex items-baseline justify-between gap-[12px] rounded-sm border px-[12px] py-[8px] text-text-sm',
            over
              ? 'border-bad-border bg-bad-bg text-bad-fg'
              : m && m.shortageG > 0n
                ? 'border-warn-border bg-warn-bg text-warn-fg'
                : 'border-divider text-fg-muted',
          )}
        >
          <span>{t('shortageComputed')}</span>
          <span className="font-mono text-[12px] tnum">
            <NumberRoll value={kgText(m && m.shortageG > 0n ? m.shortageG : 0n)} /> kg
          </span>
        </div>
      </ShakeOnError>
      {over && <ErrorMessage>{t('rule')}</ErrorMessage>}
      <FormField
        label={t('note')}
        required={discrepancy}
        error={noteMissing && note !== '' ? t('noteRequired') : null}
        hint={discrepancy ? t('noteRequired') : undefined}
      >
        {(a11y) => (
          <Textarea
            {...a11y}
            rows={3}
            maxLength={1000}
            value={note}
            onChange={(e) => {
              setNote(e.target.value);
            }}
          />
        )}
      </FormField>
      <div className="flex flex-col gap-[8px]">
        <FileDrop
          label={uploading ? t('uploading') : t('evidence')}
          hint={tLots('dropzoneLimits')}
          multiple
          disabled={uploading}
          onFiles={(fs) => void take(fs)}
        />
        {problems.map((p) => (
          <p key={p} role="alert" className="text-text-xs text-bad-fg">
            {p}
          </p>
        ))}
        {files.length > 0 && (
          <ul className="flex flex-col divide-y divide-divider border-y border-divider">
            {files.map((f) => (
              <li key={f.id} className="flex items-center justify-between gap-[10px] py-[8px]">
                <span className="truncate font-mono text-[12px] text-fg">{f.name}</span>
                <EvidenceBadge kind="DECLARED" />
              </li>
            ))}
          </ul>
        )}
      </div>
      <ErrorMessage>{error}</ErrorMessage>
      <div className="flex flex-wrap items-center justify-end gap-[8px]">
        <Button
          variant="secondary"
          onClick={() => {
            router.push('/app/transfers');
          }}
        >
          {t('cancel')}
        </Button>
        <Button disabled={!ready} loading={cmd.isPending} onClick={() => void receive()}>
          {discrepancy ? t('receiveDiscrepancy') : t('receive')}
        </Button>
      </div>
      <p className="text-text-xs text-fg-muted">{t('ruleLong')}</p>
    </div>
  );
}

function Outcome({ transfer: x, canCancel }: { transfer: TransferDTO; canCancel: boolean }) {
  const t = useTranslations('transfers');
  const errorText = useErrorText();
  const [confirm, setConfirm] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const cmd = useTransferCommand('transfer.cancel');
  const rows: [string, string][] = [
    [t('receive.good'), x.received.g === null ? '—' : formatKg(x.received.g)],
    [t('receive.damaged'), x.damaged.g === null ? '—' : formatKg(x.damaged.g)],
    [t('receive.shortage'), x.shortage.g === null ? '—' : formatKg(x.shortage.g)],
    [t('detail.dispatchedAt'), formatStamp(x.dispatchedAt)],
    [t('detail.receivedAt'), x.receivedAt ? formatStamp(x.receivedAt) : '—'],
    ...(x.carrierRef ? ([[t('detail.carrier'), x.carrierRef]] as [string, string][]) : []),
  ];
  return (
    <div className="flex flex-col gap-[14px]">
      <dl className="flex flex-col divide-y divide-divider border-y border-divider">
        {rows.map(([k, v]) => (
          <div key={k} className="flex items-baseline justify-between gap-[12px] py-[8px]">
            <dt className="text-text-sm text-fg-muted">{k}</dt>
            <dd className="tnum font-mono text-[12px] text-fg">{v}</dd>
          </div>
        ))}
      </dl>
      {x.conditionNote && (
        <p className="text-text-sm text-fg">
          <span className="text-fg-muted">{t('receive.note')}: </span>
          {x.conditionNote}
        </p>
      )}
      {canCancel && (
        <div className="flex justify-end">
          <Button
            variant="secondary"
            onClick={() => {
              setConfirm(true);
            }}
          >
            {t('cancel.action')}
          </Button>
        </div>
      )}
      <Dialog open={confirm} onOpenChange={setConfirm}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t('cancel.action')}</DialogTitle>
            <DialogDescription>{t('cancel.confirm')}</DialogDescription>
          </DialogHeader>
          <ErrorMessage>{error}</ErrorMessage>
          <DialogFooter>
            <Button
              variant="secondary"
              onClick={() => {
                setConfirm(false);
              }}
            >
              {t('detail.keep')}
            </Button>
            <Button
              loading={cmd.isPending}
              onClick={() => {
                setError(null);
                cmd.mutate(
                  { transferId: x.id },
                  {
                    onSuccess: () => {
                      setConfirm(false);
                      notify.success(t('cancel.cancelled'));
                    },
                    onError: (e) => {
                      setError(errorText(e).text);
                    },
                  },
                );
              }}
            >
              {t('cancel.action')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
