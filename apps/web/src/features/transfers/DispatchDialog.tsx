'use client';

// Dispatch dialog (screen 13): lot picker (ACTIVE lots the org holds, R1/R6) → partner select
// (ACTIVE partner links only) → read-back "Send {qty} of {code} to {org}?" → `transfer.dispatch`.
// Whole-lot transfers only; the holder changes on receipt.
import { useTranslations } from 'next-intl';
import { useState } from 'react';

import { FormField } from '@/components/domain/FormField';
import { LotPicker } from '@/components/domain/LotPicker';
import { ErrorMessage } from '@/components/motion/ShakeOnError';
import { Button } from '@/components/ui/button';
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
import { Textarea } from '@/components/ui/textarea';
import { useUsableLots } from '@/features/operations/usableLots';
import { useApiQuery } from '@/lib/api/hooks';
import { useErrorText } from '@/lib/api/useErrorText';
import { formatKg } from '@/lib/format/qty';
import { notify } from '@/lib/toast';

import { useTransferCommand } from './hooks';

import type { TransferDTO } from '@herbproof/shared';

export function DispatchDialog({
  open,
  onOpenChange,
  onDispatched,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onDispatched?: (t: TransferDTO) => void;
}) {
  const t = useTranslations('transfers.dispatch');
  const tOps = useTranslations('ops.shared');
  const errorText = useErrorText();
  const { lots, isPending } = useUsableLots();
  const partners = useApiQuery('partner.list', {}, { enabled: open });
  const active = (partners.data?.items ?? []).filter((p) => p.status === 'ACTIVE');
  const [lotId, setLotId] = useState<string | null>(null);
  const [toOrgId, setToOrgId] = useState<string | null>(null);
  const [carrierRef, setCarrierRef] = useState('');
  const [note, setNote] = useState('');
  const [step, setStep] = useState<'form' | 'confirm'>('form');
  const [error, setError] = useState<string | null>(null);
  const cmd = useTransferCommand('transfer.dispatch');
  const lot = lots.find((l) => l.id === lotId) ?? null;
  const partner = active.find((p) => p.partner.id === toOrgId) ?? null;

  const reset = () => {
    setLotId(null);
    setToOrgId(null);
    setCarrierRef('');
    setNote('');
    setStep('form');
    setError(null);
  };

  const send = async () => {
    if (!lot || !partner) return;
    setError(null);
    try {
      const res = await cmd.mutateAsync({
        lotId: lot.id,
        toOrgId: partner.partner.id,
        ...(carrierRef.trim() && { carrierRef: carrierRef.trim() }),
        ...(note.trim() && { conditionNote: note.trim() }),
      });
      notify.success(t('dispatched', { code: res.data.code }));
      onOpenChange(false);
      reset();
      onDispatched?.(res.data);
    } catch (e) {
      setError(errorText(e).text);
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        onOpenChange(o);
        if (!o) reset();
      }}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t('title')}</DialogTitle>
          <DialogDescription>{t('wholeLot')}</DialogDescription>
        </DialogHeader>
        {step === 'form' ? (
          <div className="flex flex-col gap-[14px]">
            <FormField label={t('lot')} required>
              {(a11y) => (
                <LotPicker
                  {...a11y}
                  lots={lots}
                  value={lotId}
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
              label={t('partner')}
              required
              hint={!partners.isPending && active.length === 0 ? t('partnerEmpty') : undefined}
            >
              {(a11y) => (
                <Select
                  value={toOrgId ?? undefined}
                  onValueChange={setToOrgId}
                  disabled={active.length === 0}
                >
                  <SelectTrigger {...a11y} className="w-full">
                    <SelectValue placeholder={t('partnerPlaceholder')} />
                  </SelectTrigger>
                  <SelectContent>
                    {active.map((p) => (
                      <SelectItem key={p.partner.id} value={p.partner.id}>
                        {p.partner.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            </FormField>
            <FormField label={t('carrier')} hint={t('optional')}>
              {(a11y) => (
                <Input
                  {...a11y}
                  maxLength={120}
                  value={carrierRef}
                  onChange={(e) => {
                    setCarrierRef(e.target.value);
                  }}
                />
              )}
            </FormField>
            <FormField label={t('condition')} hint={t('optional')}>
              {(a11y) => (
                <Textarea
                  {...a11y}
                  rows={2}
                  maxLength={1000}
                  value={note}
                  onChange={(e) => {
                    setNote(e.target.value);
                  }}
                />
              )}
            </FormField>
          </div>
        ) : (
          <p className="text-text-base text-fg">
            {t('readback', {
              qty: lot ? formatKg(lot.qtyG) : '',
              code: lot?.code ?? '',
              org: partner?.partner.name ?? '',
            })}
          </p>
        )}
        <ErrorMessage>{error}</ErrorMessage>
        <DialogFooter>
          {step === 'form' ? (
            <Button
              disabled={!lot || !partner}
              onClick={() => {
                setStep('confirm');
              }}
            >
              {t('next')}
            </Button>
          ) : (
            <>
              <Button
                variant="secondary"
                onClick={() => {
                  setStep('form');
                }}
              >
                {t('back')}
              </Button>
              <Button loading={cmd.isPending} onClick={() => void send()}>
                {t('confirm')}
              </Button>
            </>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
