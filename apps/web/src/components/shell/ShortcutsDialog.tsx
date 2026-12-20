'use client';

// "?" — the keyboard shortcuts (screen 00 §6).
import { useTranslations } from 'next-intl';

import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';

const ROWS = [
  ['⌘ K', 'palette'],
  ['⌘ J', 'copilot'],
  ['G L', 'lots'],
  ['G W', 'mywork'],
  ['G T', 'trace'],
  ['?', 'help'],
  ['[', 'sidebar'],
] as const;

export function ShortcutsDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
}) {
  const t = useTranslations('shell.shortcuts');
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t('title')}</DialogTitle>
        </DialogHeader>
        <dl className="grid grid-cols-[auto_1fr] items-center gap-x-[16px] gap-y-[8px]">
          {ROWS.map(([keys, label]) => (
            <div key={label} className="contents">
              <dt>
                <kbd className="rounded-sm border border-border px-[6px] py-[2px] font-mono text-text-2xs text-fg-muted">
                  {keys}
                </kbd>
              </dt>
              <dd className="text-text-sm text-fg">{t(label)}</dd>
            </div>
          ))}
        </dl>
      </DialogContent>
    </Dialog>
  );
}
