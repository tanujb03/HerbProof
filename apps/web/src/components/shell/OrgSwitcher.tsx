'use client';

// Org switcher (screen 00 §2): org name + kind, a popover of memberships (sandbox orgs get a flask),
// "Create organisation". Collapsed: a 32 px lime monogram.
import { Check, ChevronsUpDown, FlaskConical, Plus } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';

import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Link } from '@/lib/i18n/navigation';
import { cn } from '@/lib/utils';

export interface OrgOption {
  orgId: string;
  orgName: string;
  kinds: readonly string[];
  isSandbox: boolean;
}

export function OrgSwitcher({
  current,
  options,
  collapsed,
  onSwitch,
}: {
  current: OrgOption;
  options: readonly OrgOption[];
  collapsed: boolean;
  onSwitch: (orgId: string) => void;
}) {
  const t = useTranslations('shell');
  const [open, setOpen] = useState(false);
  const kind = (o: OrgOption) =>
    o.kinds
      .map((k) => (t.has(`orgKind.${k}` as never) ? t(`orgKind.${k}` as never) : k))
      .join(' · ');

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        aria-label={t('org.switcher')}
        className={cn(
          'flex h-[56px] w-full items-center gap-[8px] rounded-md px-[12px] text-left hover:bg-fg/[0.06]',
          collapsed && 'justify-center px-0',
        )}
      >
        {collapsed ? (
          <span className="grid size-[32px] place-items-center rounded-sm bg-lime font-display text-[14px] font-semibold text-ink">
            {current.orgName.charAt(0).toUpperCase()}
          </span>
        ) : (
          <>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-text-sm font-semibold text-fg">
                {current.orgName}
              </span>
              <span className="block truncate font-mono text-[11px] text-fg-muted">
                {kind(current)}
              </span>
            </span>
            <ChevronsUpDown aria-hidden className="size-[16px] shrink-0 text-fg-muted" />
          </>
        )}
      </PopoverTrigger>
      <PopoverContent align="start" className="w-[280px] p-[4px]">
        <ul role="listbox" aria-label={t('org.switcher')}>
          {options.map((o) => {
            const selected = o.orgId === current.orgId;
            return (
              <li key={o.orgId} role="option" aria-selected={selected}>
                <button
                  type="button"
                  onClick={() => {
                    setOpen(false);
                    if (!selected) onSwitch(o.orgId);
                  }}
                  className="flex w-full items-center gap-[8px] rounded-sm px-[8px] py-[6px] text-left hover:bg-bg-subtle"
                >
                  {o.isSandbox ? (
                    <FlaskConical
                      aria-label={t('org.sandbox')}
                      className="size-[16px] shrink-0 text-fg-muted"
                    />
                  ) : (
                    <span aria-hidden className="size-[16px] shrink-0" />
                  )}
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-text-sm text-fg">{o.orgName}</span>
                    <span className="block truncate font-mono text-[11px] text-fg-muted">
                      {kind(o)}
                    </span>
                  </span>
                  {selected && (
                    <Check aria-label={t('org.current')} className="size-[16px] text-fg" />
                  )}
                </button>
              </li>
            );
          })}
        </ul>
        <div className="mt-[4px] border-t border-divider pt-[4px]">
          <Link
            href="/app/settings/org?new=1"
            className="flex items-center gap-[8px] rounded-sm px-[8px] py-[6px] text-text-sm text-fg hover:bg-bg-subtle"
            onClick={() => {
              setOpen(false);
            }}
          >
            <Plus aria-hidden className="size-[16px]" />
            {t('org.create')}
          </Link>
        </div>
      </PopoverContent>
    </Popover>
  );
}
