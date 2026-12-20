'use client';

// Sandbox ribbon (screen 00 §4): 28 px striped band, mono 11 muted, "SANDBOX · You are **Processor** at
// … · Synthetic data" + Switch role · Reset. Not dismissible. Reset runs sandbox.reset after a confirm.
import { useTranslations } from 'next-intl';
import { useState } from 'react';

import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { useSandboxCommand } from '@/features/sandbox/hooks';
import { Link } from '@/lib/i18n/navigation';
import { notify } from '@/lib/toast';

export function SandboxRibbon({ role, org }: { role: string; org: string }) {
  const t = useTranslations('shell.sandbox');
  const tc = useTranslations('common');
  const te = useTranslations('errors');
  const [confirming, setConfirming] = useState(false);
  const reset = useSandboxCommand('sandbox.reset');

  return (
    <div
      role="note"
      className="synthetic-stripes flex h-[28px] shrink-0 items-center gap-[12px] border-b border-divider px-[24px] font-mono text-[11px] text-fg-muted"
    >
      <p className="min-w-0 flex-1 truncate">
        {t.rich('ribbon', {
          role,
          org,
          b: (c) => <strong className="font-semibold text-fg">{c}</strong>,
        })}
      </p>
      <Link href="/sandbox" className="shrink-0 underline-offset-2 hover:text-fg hover:underline">
        {t('switchRole')}
      </Link>
      <span aria-hidden>·</span>
      <button
        type="button"
        onClick={() => {
          setConfirming(true);
        }}
        className="shrink-0 underline-offset-2 hover:text-fg hover:underline"
      >
        {t('reset')}
      </button>
      <Dialog open={confirming} onOpenChange={setConfirming}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t('reset')}</DialogTitle>
            <DialogDescription>{t('resetConfirm')}</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="secondary"
              onClick={() => {
                setConfirming(false);
              }}
            >
              {tc('cancel')}
            </Button>
            <Button
              variant="danger"
              loading={reset.isPending}
              onClick={() => {
                reset.mutate(
                  { to: 'FULL' },
                  {
                    onSuccess: () => {
                      setConfirming(false);
                      notify.info(t('resetting'));
                    },
                    onError: (e) =>
                      notify.error(
                        te.has(e.code as never) ? te(e.code as never) : te('E_INTERNAL'),
                        e.code,
                        tc('confirm'),
                      ),
                  },
                );
              }}
            >
              {t('reset')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
