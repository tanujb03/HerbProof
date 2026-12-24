'use client';

// A dialog that asks for a reason before a decision (screens 16, 18): reject an order, return
// results to the technician, start an amendment. The confirm button stays disabled until the
// reason has at least `min` characters (the API enforces the same minimum, 10).
import { useTranslations } from 'next-intl';
import { useState } from 'react';

import { FormField } from '@/components/domain/FormField';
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
import { Textarea } from '@/components/ui/textarea';
import { useErrorText } from '@/lib/api/useErrorText';

export function ReasonDialog({
  open,
  onOpenChange,
  title,
  description,
  label,
  hint,
  confirm,
  pending = false,
  min = 10,
  onConfirm,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  title: string;
  description?: string;
  label: string;
  hint?: string;
  confirm: string;
  pending?: boolean;
  min?: number;
  onConfirm: (reason: string) => Promise<void>;
}) {
  const tc = useTranslations('common');
  const errorText = useErrorText();
  const [reason, setReason] = useState('');
  const [error, setError] = useState<string | null>(null);
  const ok = reason.trim().length >= min;
  const close = (o: boolean) => {
    onOpenChange(o);
    if (!o) {
      setReason('');
      setError(null);
    }
  };
  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          {description && <DialogDescription>{description}</DialogDescription>}
        </DialogHeader>
        <FormField label={label} required hint={hint}>
          {(a11y) => (
            <Textarea
              {...a11y}
              rows={3}
              maxLength={1000}
              value={reason}
              onChange={(e) => {
                setReason(e.target.value);
              }}
            />
          )}
        </FormField>
        <ErrorMessage>{error}</ErrorMessage>
        <DialogFooter>
          <Button
            variant="secondary"
            onClick={() => {
              close(false);
            }}
          >
            {tc('cancel')}
          </Button>
          <Button
            disabled={!ok}
            loading={pending}
            onClick={() => {
              setError(null);
              onConfirm(reason.trim())
                .then(() => {
                  setReason('');
                })
                .catch((e: unknown) => {
                  setError(errorText(e).text);
                });
            }}
          >
            {confirm}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
