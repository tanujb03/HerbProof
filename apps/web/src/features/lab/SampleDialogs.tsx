'use client';

// Screen 15 dialogs. TakeSampleDialog: lot picker (usable lots, R1/R6), sample mass (QtyInput) with
// the live helper "Lot after sampling: x kg", optional seal id, and "Request a test now", which
// chains into RequestTestForm after `sample.create`. RequestTestForm: lab (ACTIVE partner labs, or
// the org itself when it is a lab) and spec version — APPROVED versions only, for the lot's material
// and form — then `testOrder.request` and `sample.send` (the sample goes with the order).
import { useQueries } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { useState } from 'react';

import { FormField } from '@/components/domain/FormField';
import { LotPicker } from '@/components/domain/LotPicker';
import { kgText, parseQty } from '@/components/domain/qty';
import { QtyInput } from '@/components/domain/QtyInput';
import { ErrorMessage } from '@/components/motion/ShakeOnError';
import { useActiveMembership } from '@/components/shell/useActiveMembership';
import { Button } from '@/components/ui/button';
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { useUsableLots } from '@/features/operations/usableLots';
import { apiQuery } from '@/lib/api/client';
import { useApiQuery } from '@/lib/api/hooks';
import { keyOf } from '@/lib/api/queryKeys';
import { useErrorText } from '@/lib/api/useErrorText';
import { notify } from '@/lib/toast';

import { useLabCommand } from './hooks';

import type { Form, SampleDTO } from '@herbproof/shared';

export interface SampleTarget {
  sampleId: string;
  sampleCode: string;
  materialId: string | null;
  botanicalName: string;
  form: Form;
}

export function TakeSampleDialog({
  open,
  onOpenChange,
  presetLotKey,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  presetLotKey?: string | null;
}) {
  const t = useTranslations('lab.samples');
  const tOps = useTranslations('ops.shared');
  const errorText = useErrorText();
  const { lots, isPending } = useUsableLots();
  const [lotId, setLotId] = useState<string | null>(null);
  const [kg, setKg] = useState('');
  const [seal, setSeal] = useState('');
  const [requestNow, setRequestNow] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [made, setMade] = useState<SampleTarget | null>(null);
  const cmd = useLabCommand('sample.create');
  const lot =
    lots.find((l) => l.id === lotId) ??
    (presetLotKey
      ? lots.find((l) => l.code === presetLotKey || l.id === presetLotKey)
      : undefined) ??
    null;
  const g = parseQty(kg, 'kg').grams;
  const after = lot && g !== null ? BigInt(lot.qtyG) - g : null;
  const tooMuch = after !== null && after < 0n;

  const close = (o: boolean) => {
    onOpenChange(o);
    if (!o) {
      setLotId(null);
      setKg('');
      setSeal('');
      setError(null);
      setMade(null);
    }
  };

  const take = async () => {
    if (!lot) return;
    setError(null);
    try {
      const res = await cmd.mutateAsync({
        lotId: lot.id,
        qtyKg: kg.trim(),
        ...(seal.trim() && { sealId: seal.trim() }),
      });
      const s: SampleDTO = res.data;
      notify.success(t('taken', { code: s.code }));
      if (requestNow)
        setMade({
          sampleId: s.id,
          sampleCode: s.code,
          materialId: lot.material.id,
          botanicalName: lot.material.botanicalName,
          form: lot.form,
        });
      else close(false);
    } catch (e) {
      setError(errorText(e).text);
    }
  };

  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogContent>
        {made ? (
          <RequestTestForm
            target={made}
            onDone={() => {
              close(false);
            }}
          />
        ) : (
          <>
            <DialogHeader>
              <DialogTitle>{t('take')}</DialogTitle>
              <DialogDescription>{t('takeHint')}</DialogDescription>
            </DialogHeader>
            <div className="flex flex-col gap-[14px]">
              <FormField label={t('lot')} required>
                {(a11y) => (
                  <LotPicker
                    {...a11y}
                    lots={lots}
                    value={lot?.id ?? null}
                    loading={isPending}
                    onChange={(l) => {
                      setLotId(l.id);
                    }}
                    placeholder={tOps('picker')}
                    searchPlaceholder={tOps('search')}
                    emptyText={tOps('pickerEmpty')}
                  />
                )}
              </FormField>
              <FormField
                label={t('mass')}
                required
                error={tooMuch ? t('tooMuch') : null}
                hint={
                  after !== null && !tooMuch
                    ? t('after', { qty: `${kgText(after)} kg` })
                    : undefined
                }
              >
                {(a11y) => (
                  <QtyInput
                    id={a11y.id}
                    aria-describedby={a11y['aria-describedby']}
                    value={kg}
                    unitSwitch={false}
                    hideHelper
                    onChange={setKg}
                  />
                )}
              </FormField>
              <FormField label={t('seal')} hint={t('optional')}>
                {(a11y) => (
                  <Input
                    {...a11y}
                    maxLength={60}
                    value={seal}
                    onChange={(e) => {
                      setSeal(e.target.value);
                    }}
                  />
                )}
              </FormField>
              <label className="flex items-center gap-[8px] text-text-sm text-fg">
                <Checkbox
                  checked={requestNow}
                  onCheckedChange={(c) => {
                    setRequestNow(c === true);
                  }}
                />
                {t('requestNow')}
              </label>
            </div>
            <ErrorMessage>{error}</ErrorMessage>
            <DialogFooter>
              <Button
                disabled={!lot || g === null || g <= 0n || tooMuch}
                loading={cmd.isPending}
                onClick={() => void take()}
              >
                {requestNow ? t('takeAndRequest') : t('takeOnly')}
              </Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}

/** Lab + approved spec version → `testOrder.request`, then `sample.send`. */
export function RequestTestForm({ target, onDone }: { target: SampleTarget; onDone: () => void }) {
  const t = useTranslations('lab.request');
  const errorText = useErrorText();
  const { membership } = useActiveMembership();
  const partners = useApiQuery('partner.list', {});
  const labs = [
    ...(membership?.kinds.includes('LAB')
      ? [{ id: membership.orgId, name: membership.orgName }]
      : []),
    ...(partners.data?.items ?? [])
      .filter((p) => p.status === 'ACTIVE' && p.partner.kinds.includes('LAB'))
      .map((p) => ({ id: p.partner.id, name: p.partner.name })),
  ];
  const specs = useApiQuery(
    'spec.list',
    target.materialId ? { materialId: target.materialId } : {},
  );
  // Same material (by botanical name when the sample row has no material id) and same form.
  const candidates = (specs.data?.items ?? []).filter(
    (s) =>
      s.approvedVersion !== null &&
      s.form === target.form &&
      s.material.botanicalName === target.botanicalName,
  );
  const details = useQueries({
    queries: candidates.map((s) => ({
      queryKey: keyOf('spec.get', { specId: s.id }),
      queryFn: () => apiQuery('spec.get', { specId: s.id }),
    })),
  });
  const versions = details.flatMap((d) =>
    (d.data?.versions ?? [])
      .filter((v) => v.status === 'APPROVED')
      .map((v) => ({
        id: v.id,
        label: `${d.data?.name ?? ''} · v${String(v.version)}`,
        demo: v.isDemo,
      })),
  );
  const [labOrgId, setLabOrgId] = useState<string | null>(null);
  const [versionId, setVersionId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  // Once the order exists, a retry only sends the sample (never a second request).
  const [created, setCreated] = useState<{ id: string; code: string } | null>(null);
  const request = useLabCommand('testOrder.request');
  const send = useLabCommand('sample.send');

  const submit = async () => {
    if (!labOrgId || !versionId) return;
    setError(null);
    try {
      let order = created;
      if (!order) {
        const res = await request.mutateAsync({
          sampleId: target.sampleId,
          labOrgId,
          specVersionId: versionId,
        });
        order = { id: res.data.id, code: res.data.code };
        setCreated(order);
      }
      await send.mutateAsync({ sampleId: target.sampleId, testOrderId: order.id });
      notify.success(t('requested', { code: order.code }));
      onDone();
    } catch (e) {
      setError(errorText(e).text);
    }
  };

  return (
    <>
      <DialogHeader>
        <DialogTitle>{t('title')}</DialogTitle>
        <DialogDescription>
          {t('for', { code: target.sampleCode })} · <i>{target.botanicalName}</i>
        </DialogDescription>
      </DialogHeader>
      <div className="flex flex-col gap-[14px]">
        <FormField
          label={t('lab')}
          required
          hint={!partners.isPending && labs.length === 0 ? t('noLab') : undefined}
        >
          {(a11y) => (
            <Select value={labOrgId ?? undefined} onValueChange={setLabOrgId}>
              <SelectTrigger {...a11y} className="w-full">
                <SelectValue placeholder={t('labPlaceholder')} />
              </SelectTrigger>
              <SelectContent>
                {labs.map((l) => (
                  <SelectItem key={l.id} value={l.id}>
                    {l.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
        </FormField>
        <FormField
          label={t('spec')}
          required
          hint={
            !specs.isPending && versions.length === 0 && details.every((d) => !d.isPending)
              ? t('noSpec')
              : t('specHint')
          }
        >
          {(a11y) => (
            <Select value={versionId ?? undefined} onValueChange={setVersionId}>
              <SelectTrigger {...a11y} className="w-full">
                <SelectValue placeholder={t('specPlaceholder')} />
              </SelectTrigger>
              <SelectContent>
                {versions.map((v) => (
                  <SelectItem key={v.id} value={v.id}>
                    {v.label}
                    {v.demo ? ` (${t('demo')})` : ''}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
        </FormField>
      </div>
      <ErrorMessage>{error}</ErrorMessage>
      <DialogFooter>
        <Button variant="secondary" onClick={onDone}>
          {t('later')}
        </Button>
        <Button
          disabled={!created && (!labOrgId || !versionId)}
          loading={request.isPending || send.isPending}
          onClick={() => void submit()}
        >
          {t('submit')}
        </Button>
      </DialogFooter>
    </>
  );
}

export function RequestTestDialog({
  target,
  onOpenChange,
}: {
  target: SampleTarget | null;
  onOpenChange: (o: boolean) => void;
}) {
  return (
    <Dialog open={target !== null} onOpenChange={onOpenChange}>
      <DialogContent>
        {target && (
          <RequestTestForm
            target={target}
            onDone={() => {
              onOpenChange(false);
            }}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}
