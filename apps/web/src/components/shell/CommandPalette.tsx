'use client';

// ⌘K palette (DS §9.17, P55): groups Lots / Orders / Reviews / Actions / Navigate. Lots search the API
// (lot.list q, debounced); orders and reviews are the recent ones, filtered here by code; actions come
// from the client manifest filtered by role; Navigate lists the role-filtered nav.
import { useQuery } from '@tanstack/react-query';
import { FlaskConical, Gavel, Zap } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';

import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandShortcut,
} from '@/components/ui/command';
import { apiQuery } from '@/lib/api/client';
import { useApiQuery } from '@/lib/api/hooks';
import { useRouter } from '@/lib/i18n/navigation';

import { visibleNav } from './nav';
import { paletteActions } from './paletteActions';

import type { Role } from '@herbproof/shared';

const SHORTCUT: Partial<Record<string, string>> = { mywork: 'G W', lots: 'G L', trace: 'G T' };

function useDebounced(value: string, ms: number) {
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

export function CommandPalette({
  open,
  onOpenChange,
  roles,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  roles: readonly Role[];
}) {
  const t = useTranslations('shell');
  const locale = useLocale();
  const router = useRouter();
  const [search, setSearch] = useState('');
  const q = useDebounced(search.trim(), 200);

  const isLab = roles.some((r) => r === 'LAB_TECH' || r === 'LAB_SIGNATORY');
  const seesLots = roles.some((r) =>
    ['COLLECTOR', 'PROCESSOR', 'QA_MANAGER', 'ORG_ADMIN'].includes(r),
  );
  const isQa = roles.includes('QA_MANAGER');

  const lots = useQuery({
    queryKey: ['lot.list', { q, limit: 5 }],
    queryFn: ({ signal }) => apiQuery('lot.list', { q, limit: 5 }, { signal }),
    enabled: open && seesLots && q.length >= 2,
  });
  const orders = useApiQuery(
    'testOrder.list',
    { side: isLab ? 'LAB' : 'REQUESTER', limit: 25 },
    { enabled: open && (isLab || seesLots) },
  );
  const reviews = useApiQuery('qa.list', { limit: 25 }, { enabled: open && isQa });

  const go = (href: string) => {
    onOpenChange(false);
    setSearch('');
    router.push(href);
  };

  return (
    <CommandDialog
      open={open}
      onOpenChange={onOpenChange}
      title={t('palette.title')}
      description={t('palette.description')}
    >
      <CommandInput
        placeholder={t('palette.placeholder')}
        value={search}
        onValueChange={setSearch}
      />
      <CommandList>
        <CommandEmpty>{lots.isFetching ? t('palette.searching') : t('palette.empty')}</CommandEmpty>
        {(lots.data?.items.length ?? 0) > 0 && (
          <CommandGroup heading={t('palette.groups.lots')}>
            {lots.data?.items
              .filter((l) => l.code)
              .map((l) => (
                <CommandItem
                  key={l.id}
                  value={`lot ${l.code ?? ''} ${l.material.botanicalName}`}
                  onSelect={() => {
                    go(`/app/lots/${encodeURIComponent(l.code ?? '')}`);
                  }}
                >
                  <span
                    aria-hidden
                    className="size-[12px] shrink-0 rounded-xs bg-[image:var(--resin-gradient)]"
                  />
                  <span className="font-mono">{l.code}</span>
                  <span className="truncate text-text-xs italic text-fg-muted">
                    {l.material.botanicalName}
                  </span>
                </CommandItem>
              ))}
          </CommandGroup>
        )}
        {(orders.data?.items.length ?? 0) > 0 && (
          <CommandGroup heading={t('palette.groups.orders')}>
            {orders.data?.items.slice(0, 8).map((o) => (
              <CommandItem
                key={o.id}
                value={`order ${o.code}`}
                onSelect={() => {
                  go(isLab ? `/app/lab/orders/${o.code}` : `/app/lab/orders/${o.code}`);
                }}
              >
                <FlaskConical />
                <span className="font-mono">{o.code}</span>
              </CommandItem>
            ))}
          </CommandGroup>
        )}
        {(reviews.data?.items.length ?? 0) > 0 && (
          <CommandGroup heading={t('palette.groups.reviews')}>
            {reviews.data?.items.slice(0, 8).map((r) => (
              <CommandItem
                key={r.id}
                value={`review ${r.code} ${r.lot.code ?? ''}`}
                onSelect={() => {
                  go(`/app/qa/reviews/${r.id}`);
                }}
              >
                <Gavel />
                <span className="font-mono">{r.code}</span>
                {r.lot.code && (
                  <span className="font-mono text-text-xs text-fg-muted">{r.lot.code}</span>
                )}
              </CommandItem>
            ))}
          </CommandGroup>
        )}
        <CommandGroup heading={t('palette.groups.actions')}>
          {paletteActions(roles, locale).map((a) => (
            <CommandItem
              key={a.name}
              value={`action ${a.label} ${a.name}`}
              onSelect={() => {
                go(a.href);
              }}
            >
              <Zap />
              {a.label}
            </CommandItem>
          ))}
        </CommandGroup>
        <CommandGroup heading={t('palette.groups.navigate')}>
          {visibleNav(roles).map((n) => {
            const Icon = n.icon;
            return (
              <CommandItem
                key={n.key}
                value={`nav ${t(`nav.items.${n.key}`)}`}
                onSelect={() => {
                  go(n.href);
                }}
              >
                <Icon />
                {t(`nav.items.${n.key}`)}
                {SHORTCUT[n.key] && <CommandShortcut>{SHORTCUT[n.key]}</CommandShortcut>}
              </CommandItem>
            );
          })}
        </CommandGroup>
      </CommandList>
    </CommandDialog>
  );
}
