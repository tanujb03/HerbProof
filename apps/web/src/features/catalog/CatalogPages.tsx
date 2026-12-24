'use client';

// Catalog (screen 22, `/app/catalog/materials`) and the spec list (screen 23, `/app/catalog/specs`).
// Materials: table Material (common name + botanical italic) · Part · Lots (held by this org), and
// "+ Material" (ORG_ADMIN, QA_MANAGER; the shared catalog is closed to the sandbox). Specs: table
// Spec · Material · Form · Approved · Latest, and "New spec" → the spec page.
import { useTranslations } from 'next-intl';
import { useMemo, useState } from 'react';

import { DataTable } from '@/components/domain/DataTable';
import { FormField } from '@/components/domain/FormField';
import { MaterialCombobox } from '@/components/domain/MaterialCombobox';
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
import { useApiQuery } from '@/lib/api/hooks';
import { useErrorText } from '@/lib/api/useErrorText';
import { useRouter } from '@/lib/i18n/navigation';
import { notify } from '@/lib/toast';
import { BOTANICAL_NAME_RE, Form, PlantPart, type MaterialDTO, type Role } from '@herbproof/shared';

import { useCatalogCommand, useMaterials, useSpecs } from './hooks';

import type { ColumnDef } from '@tanstack/react-table';

const CATALOG: readonly Role[] = ['ORG_ADMIN', 'QA_MANAGER'];
const PARTS = Object.values(PlantPart) as PlantPart[];
const FORMS = Object.values(Form) as Form[];

export const specHref = (id: string) => `/app/catalog/specs/${encodeURIComponent(id)}`;

function useCatalogRole() {
  const { membership } = useActiveMembership();
  return {
    canEdit: (membership?.roles ?? []).some((r) => CATALOG.includes(r)),
    isSandbox: membership?.isSandbox ?? false,
  };
}

// ── Materials ──

export function MaterialsPage() {
  const t = useTranslations('catalog.materials');
  const tShell = useTranslations('shell');
  const tPart = useTranslations('lots.part');
  const { canEdit, isSandbox } = useCatalogRole();
  const q = useMaterials({ q: '' });
  const usage = useApiQuery('material.usage', {});
  const lots = useMemo(
    () => new Map((usage.data?.items ?? []).map((u) => [u.materialId, u.lots])),
    [usage.data],
  );
  const [adding, setAdding] = useState(false);
  const rows = q.data?.items ?? [];

  const columns: ColumnDef<MaterialDTO>[] = [
    {
      id: 'material',
      header: () => t('columns.material'),
      cell: ({ row }) => (
        <span className="flex min-w-0 flex-col">
          <span className="truncate text-text-sm font-medium text-fg">
            {row.original.commonNames[0] ?? row.original.botanicalName}
          </span>
          <i className="truncate text-text-xs text-fg-muted">{row.original.botanicalName}</i>
        </span>
      ),
    },
    {
      id: 'part',
      meta: { width: '160px' },
      header: () => t('columns.part'),
      cell: ({ row }) => tPart(row.original.plantPart),
    },
    {
      id: 'lots',
      meta: { width: '100px', numeric: true },
      header: () => t('columns.lots'),
      cell: ({ row }) => (
        <span className="tnum font-mono text-[12px] text-fg">{lots.get(row.original.id) ?? 0}</span>
      ),
    },
  ];

  return (
    <>
      <PageHeader
        kicker={tShell('kicker.organisation')}
        title={t('title')}
        description={t('description')}
        actions={
          canEdit && !isSandbox ? (
            <Button
              onClick={() => {
                setAdding(true);
              }}
            >
              {t('add')}
            </Button>
          ) : undefined
        }
      />
      <QueryBoundary
        query={q}
        skeleton={<TableSkeleton rows={8} widths={['50%', '160px', '100px']} />}
      >
        {rows.length === 0 ? (
          <EmptyState sketch="empty-leaf" title={t('empty')} />
        ) : (
          <DataTable caption={t('title')} data={rows} columns={columns} getRowId={(m) => m.id} />
        )}
      </QueryBoundary>
      <MaterialDialog open={adding} onOpenChange={setAdding} />
    </>
  );
}

function MaterialDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
}) {
  const t = useTranslations('catalog.materials');
  const tPart = useTranslations('lots.part');
  const tCommon = useTranslations('common');
  const errorText = useErrorText();
  const create = useCatalogCommand('material.create');
  const [common, setCommon] = useState('');
  const [botanical, setBotanical] = useState('');
  const [part, setPart] = useState<PlantPart | null>(null);
  const [error, setError] = useState<string | null>(null);
  const valid = BOTANICAL_NAME_RE.test(botanical.trim()) && part !== null;

  const save = async () => {
    if (!part) return;
    setError(null);
    try {
      const res = await create.mutateAsync({
        botanicalName: botanical.trim(),
        commonNames: common
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
        plantPart: part,
      });
      notify.success(t('created', { name: res.data.commonNames[0] ?? res.data.botanicalName }));
      onOpenChange(false);
      setCommon('');
      setBotanical('');
      setPart(null);
    } catch (e) {
      setError(errorText(e).text);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t('dialog.title')}</DialogTitle>
        </DialogHeader>
        <div className="flex flex-col gap-[14px]">
          <FormField label={t('dialog.common')} hint={t('dialog.commonHint')}>
            {(a11y) => (
              <Input
                {...a11y}
                value={common}
                onChange={(e) => {
                  setCommon(e.target.value);
                }}
              />
            )}
          </FormField>
          <FormField label={t('dialog.botanical')} hint={t('dialog.botanicalHint')} required>
            {(a11y) => (
              <Input
                {...a11y}
                className="italic"
                value={botanical}
                onChange={(e) => {
                  setBotanical(e.target.value);
                }}
              />
            )}
          </FormField>
          <FormField label={t('dialog.part')} required>
            {(a11y) => (
              <Select
                value={part ?? undefined}
                onValueChange={(v) => {
                  setPart(v as PlantPart);
                }}
              >
                <SelectTrigger {...a11y} className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {PARTS.map((p) => (
                    <SelectItem key={p} value={p}>
                      {tPart(p)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          </FormField>
          <ErrorMessage>{error}</ErrorMessage>
        </div>
        <DialogFooter>
          <Button
            variant="secondary"
            onClick={() => {
              onOpenChange(false);
            }}
          >
            {tCommon('cancel')}
          </Button>
          <Button disabled={!valid} loading={create.isPending} onClick={() => void save()}>
            {t('dialog.confirm')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ── Specs ──

type SpecRow = NonNullable<ReturnType<typeof useSpecs>['data']>['items'][number];

export function SpecsPage() {
  const t = useTranslations('catalog.specs');
  const tShell = useTranslations('shell');
  const tForm = useTranslations('lots.form');
  const router = useRouter();
  const { canEdit } = useCatalogRole();
  const q = useSpecs({});
  const [adding, setAdding] = useState(false);
  const rows = q.data?.items ?? [];

  const columns: ColumnDef<SpecRow>[] = [
    {
      id: 'spec',
      header: () => t('list.spec'),
      cell: ({ row }) => (
        <span className="block truncate text-text-sm font-medium text-fg">{row.original.name}</span>
      ),
    },
    {
      id: 'material',
      header: () => t('list.material'),
      cell: ({ row }) => <i className="block truncate">{row.original.material.botanicalName}</i>,
    },
    {
      id: 'form',
      meta: { width: '130px' },
      header: () => t('list.form'),
      cell: ({ row }) => tForm(row.original.form),
    },
    {
      id: 'approved',
      meta: { width: '110px', numeric: true },
      header: () => t('list.approved'),
      cell: ({ row }) => (
        <span className="font-mono text-[12px] text-fg">
          {row.original.approvedVersion
            ? `v${String(row.original.approvedVersion)}`
            : t('list.none')}
        </span>
      ),
    },
    {
      id: 'latest',
      meta: { width: '100px', numeric: true },
      header: () => t('list.latest'),
      cell: ({ row }) => (
        <span className="font-mono text-[12px] text-fg-muted">
          {row.original.latestVersion ? `v${String(row.original.latestVersion)}` : '—'}
        </span>
      ),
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
                setAdding(true);
              }}
            >
              {t('new')}
            </Button>
          ) : undefined
        }
      />
      <QueryBoundary
        query={q}
        skeleton={<TableSkeleton rows={6} widths={['30%', '30%', '130px', '110px', '100px']} />}
      >
        {rows.length === 0 ? (
          <EmptyState sketch="empty-leaf" title={t('empty')} />
        ) : (
          <DataTable
            caption={t('title')}
            data={rows}
            columns={columns}
            getRowId={(s) => s.id}
            hiddenColumns={[]}
            onRowClick={(s) => {
              router.push(specHref(s.id));
            }}
          />
        )}
      </QueryBoundary>
      <SpecDialog
        open={adding}
        onOpenChange={setAdding}
        onCreated={(id) => {
          router.push(specHref(id));
        }}
      />
    </>
  );
}

function SpecDialog({
  open,
  onOpenChange,
  onCreated,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  onCreated: (id: string) => void;
}) {
  const t = useTranslations('catalog.specs');
  const tLots = useTranslations('lots.create');
  const tForm = useTranslations('lots.form');
  const tCommon = useTranslations('common');
  const errorText = useErrorText();
  const create = useCatalogCommand('spec.create');
  const [name, setName] = useState('');
  const [materialId, setMaterialId] = useState<string | null>(null);
  const [form, setForm] = useState<Form | null>(null);
  const [error, setError] = useState<string | null>(null);
  const valid = name.trim().length > 0 && materialId !== null && form !== null;

  const save = async () => {
    if (!materialId || !form) return;
    setError(null);
    try {
      const res = await create.mutateAsync({ name: name.trim(), materialId, form });
      notify.success(t('created', { name: res.data.name }));
      onOpenChange(false);
      onCreated(res.data.id);
    } catch (e) {
      setError(errorText(e).text);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t('newDialog.title')}</DialogTitle>
        </DialogHeader>
        <div className="flex flex-col gap-[14px]">
          <FormField label={t('newDialog.name')} required>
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
          <FormField label={t('newDialog.material')} required>
            {(a11y) => (
              <MaterialCombobox
                {...a11y}
                value={materialId}
                onChange={(id) => {
                  setMaterialId(id);
                }}
                placeholder={tLots('materialPlaceholder')}
                searchPlaceholder={tLots('materialPlaceholder')}
                emptyText={t('empty')}
              />
            )}
          </FormField>
          <FormField label={t('newDialog.form')} required>
            {(a11y) => (
              <Select
                value={form ?? undefined}
                onValueChange={(v) => {
                  setForm(v as Form);
                }}
              >
                <SelectTrigger {...a11y} className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {FORMS.map((f) => (
                    <SelectItem key={f} value={f}>
                      {tForm(f)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          </FormField>
          <ErrorMessage>{error}</ErrorMessage>
        </div>
        <DialogFooter>
          <Button
            variant="secondary"
            onClick={() => {
              onOpenChange(false);
            }}
          >
            {tCommon('cancel')}
          </Button>
          <Button disabled={!valid} loading={create.isPending} onClick={() => void save()}>
            {t('newDialog.confirm')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
