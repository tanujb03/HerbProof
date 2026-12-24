'use client';

// Sites (screen 24, `/app/sites`): table Site · Type · District / State · Shown as, no map (privacy:
// coordinates never leave the org; others see district/state per the site's public precision).
// "Add site" and Edit (ORG_ADMIN, COLLECTOR, PROCESSOR) open one dialog. Phones: cards with a pin.
import { MapPin } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';

import { DataTable } from '@/components/domain/DataTable';
import { FormField } from '@/components/domain/FormField';
import { ErrorMessage } from '@/components/motion/ShakeOnError';
import { PageHeader } from '@/components/shell/PageHeader';
import { useActiveMembership } from '@/components/shell/useActiveMembership';
import { EmptyState } from '@/components/states/EmptyState';
import { QueryBoundary } from '@/components/states/QueryBoundary';
import { TableSkeleton } from '@/components/states/Skeletons';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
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
import { useErrorText } from '@/lib/api/useErrorText';
import { notify } from '@/lib/toast';
import {
  PublicPrecision,
  SiteType,
  STATES_AND_UTS,
  type Role,
  type SiteDTO,
} from '@herbproof/shared';

import { useCatalogCommand, useSites } from './hooks';

import type { ColumnDef } from '@tanstack/react-table';

const SITE_ROLES: readonly Role[] = ['ORG_ADMIN', 'COLLECTOR', 'PROCESSOR'];
const TYPES = Object.values(SiteType) as SiteType[];
const PRECISIONS = Object.values(PublicPrecision) as PublicPrecision[];

export function SitesPage() {
  const t = useTranslations('catalog.sites');
  const tShell = useTranslations('shell');
  const tType = useTranslations('siteType');
  const { membership } = useActiveMembership();
  const canEdit = (membership?.roles ?? []).some((r) => SITE_ROLES.includes(r));
  const q = useSites();
  const rows = q.data?.items ?? [];
  const [editing, setEditing] = useState<SiteDTO | 'new' | null>(null);

  const editButton = (s: SiteDTO) =>
    canEdit ? (
      <Button
        size="sm"
        variant="ghost"
        onClick={() => {
          setEditing(s);
        }}
      >
        {t('edit')}
      </Button>
    ) : null;

  const columns: ColumnDef<SiteDTO>[] = [
    {
      id: 'site',
      header: () => t('columns.site'),
      cell: ({ row }) => (
        <span className="block truncate font-medium text-fg">{row.original.name}</span>
      ),
    },
    {
      id: 'type',
      meta: { width: '170px' },
      header: () => t('columns.type'),
      cell: ({ row }) => tType(row.original.type),
    },
    {
      id: 'region',
      header: () => t('columns.region'),
      cell: ({ row }) => `${row.original.district}, ${row.original.state}`,
    },
    {
      id: 'shown',
      meta: { width: '170px' },
      header: () => t('columns.shown'),
      cell: ({ row }) => (
        <span className="text-text-xs text-fg-muted">
          {t(`precision.${row.original.publicPrecision}`)}
        </span>
      ),
    },
    {
      id: 'actions',
      meta: { width: '90px' },
      header: () => <span className="sr-only">{t('edit')}</span>,
      cell: ({ row }) => <span className="flex justify-end">{editButton(row.original)}</span>,
    },
  ];

  return (
    <>
      <PageHeader
        kicker={tShell('kicker.organisation')}
        title={t('title')}
        description={t('description')}
        actions={
          canEdit ? (
            <Button
              onClick={() => {
                setEditing('new');
              }}
            >
              {t('add')}
            </Button>
          ) : undefined
        }
      />
      <QueryBoundary
        query={q}
        skeleton={<TableSkeleton rows={5} widths={['30%', '170px', '30%', '170px', '90px']} />}
      >
        {rows.length === 0 ? (
          <EmptyState sketch="empty-leaf" title={t('empty')} />
        ) : (
          <>
            <div className="max-md:hidden">
              <DataTable
                caption={t('title')}
                data={rows}
                columns={columns}
                getRowId={(s) => s.id}
              />
            </div>
            <ul className="flex flex-col gap-[8px] md:hidden">
              {rows.map((s) => (
                <li
                  key={s.id}
                  className="flex items-start gap-[10px] rounded-md border border-border bg-bg-card p-[12px]"
                >
                  <MapPin aria-hidden className="mt-[2px] size-[18px] shrink-0 text-fg-muted" />
                  <span className="flex min-w-0 flex-1 flex-col gap-[2px]">
                    <span className="truncate text-text-sm font-medium text-fg">{s.name}</span>
                    <span className="text-text-xs text-fg-muted">
                      {tType(s.type)} · {s.district}, {s.state}
                    </span>
                    <span className="text-text-xs text-fg-faint">
                      {t(`precision.${s.publicPrecision}`)}
                    </span>
                  </span>
                  {editButton(s)}
                </li>
              ))}
            </ul>
          </>
        )}
      </QueryBoundary>
      <p className="mt-[12px] text-text-xs text-fg-muted">{t('privacy')}</p>
      {editing !== null && (
        <SiteDialog
          key={editing === 'new' ? 'new' : editing.id}
          site={editing === 'new' ? null : editing}
          onClose={() => {
            setEditing(null);
          }}
        />
      )}
    </>
  );
}

function SiteDialog({ site, onClose }: { site: SiteDTO | null; onClose: () => void }) {
  const t = useTranslations('catalog.sites');
  const tType = useTranslations('siteType');
  const tCommon = useTranslations('common');
  const errorText = useErrorText();
  const create = useCatalogCommand('site.create');
  const update = useCatalogCommand('site.update');
  const [name, setName] = useState(site?.name ?? '');
  const [type, setType] = useState<SiteType | ''>(site?.type ?? '');
  const [district, setDistrict] = useState(site?.district ?? '');
  const [state, setState] = useState(site?.state ?? '');
  const [lat, setLat] = useState(site?.lat ?? '');
  const [lng, setLng] = useState(site?.lng ?? '');
  const [precision, setPrecision] = useState<PublicPrecision>(site?.publicPrecision ?? 'DISTRICT');
  const [error, setError] = useState<string | null>(null);
  const st = STATES_AND_UTS.find((s) => s === state);
  const coordsOk = (lat.trim() === '') === (lng.trim() === '');
  const valid = name.trim() && type && district.trim() && st && coordsOk;

  const save = async () => {
    if (!type || !st) return;
    setError(null);
    const coords = lat.trim() ? { lat: lat.trim(), lng: lng.trim() } : { lat: null, lng: null };
    try {
      if (site) {
        await update.mutateAsync({
          siteId: site.id,
          name: name.trim(),
          type,
          district: district.trim(),
          state: st,
          ...coords,
          publicPrecision: precision,
        });
        notify.success(t('updated', { name: name.trim() }));
      } else {
        await create.mutateAsync({
          name: name.trim(),
          type,
          district: district.trim(),
          state: st,
          ...coords,
          publicPrecision: precision,
        });
        notify.success(t('created', { name: name.trim() }));
      }
      onClose();
    } catch (e) {
      setError(errorText(e).text);
    }
  };

  return (
    <Dialog
      open
      onOpenChange={(o) => {
        if (!o) onClose();
      }}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>
            {site ? t('dialog.editTitle', { name: site.name }) : t('dialog.title')}
          </DialogTitle>
        </DialogHeader>
        <div className="grid gap-[14px] sm:grid-cols-2">
          <FormField className="sm:col-span-2" label={t('dialog.name')} required>
            {(a11y) => (
              <Input
                {...a11y}
                value={name}
                maxLength={120}
                onChange={(e) => {
                  setName(e.target.value);
                }}
              />
            )}
          </FormField>
          <FormField label={t('dialog.type')} required>
            {(a11y) => (
              <Select
                value={type || undefined}
                onValueChange={(v) => {
                  setType(v as SiteType);
                }}
              >
                <SelectTrigger {...a11y} className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {TYPES.map((x) => (
                    <SelectItem key={x} value={x}>
                      {tType(x)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          </FormField>
          <FormField label={t('dialog.district')} required>
            {(a11y) => (
              <Input
                {...a11y}
                value={district}
                maxLength={80}
                onChange={(e) => {
                  setDistrict(e.target.value);
                }}
              />
            )}
          </FormField>
          <FormField className="sm:col-span-2" label={t('dialog.state')} required>
            {(a11y) => (
              <Select value={state || undefined} onValueChange={setState}>
                <SelectTrigger {...a11y} className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {STATES_AND_UTS.map((x) => (
                    <SelectItem key={x} value={x}>
                      {x}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          </FormField>
          <FormField label={t('dialog.lat')} hint={t('dialog.coordsHint')}>
            {(a11y) => (
              <Input
                {...a11y}
                inputMode="decimal"
                className="tnum font-mono"
                value={lat}
                onChange={(e) => {
                  setLat(e.target.value);
                }}
              />
            )}
          </FormField>
          <FormField label={t('dialog.lng')}>
            {(a11y) => (
              <Input
                {...a11y}
                inputMode="decimal"
                className="tnum font-mono"
                value={lng}
                onChange={(e) => {
                  setLng(e.target.value);
                }}
              />
            )}
          </FormField>
          <FormField className="sm:col-span-2" label={t('dialog.precision')}>
            {(a11y) => (
              <Select
                value={precision}
                onValueChange={(v) => {
                  setPrecision(v as PublicPrecision);
                }}
              >
                <SelectTrigger {...a11y} className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {PRECISIONS.map((p) => (
                    <SelectItem key={p} value={p}>
                      {t(`precision.${p}`)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          </FormField>
          <ErrorMessage>{error}</ErrorMessage>
        </div>
        <DialogFooter>
          <Button variant="secondary" onClick={onClose}>
            {tCommon('cancel')}
          </Button>
          <Button
            disabled={!valid}
            loading={create.isPending || update.isPending}
            onClick={() => void save()}
          >
            {site ? t('dialog.save') : t('dialog.confirm')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
