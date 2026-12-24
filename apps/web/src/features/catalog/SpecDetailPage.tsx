'use client';

// A spec (screen 23, `/app/catalog/specs/[id]`): version chips (draft / approved / retired); the
// warn banner "DEMO VALUES — not official pharmacopoeial limits" whenever the version is a demo;
// the parameter table — an editor on a DRAFT (Parameter, Code, Method, Rule, Limit, Unit,
// Required; ORG_ADMIN / QA_MANAGER), read-only otherwise; "Compare v(n−1) ↔ v(n)" (added / removed /
// changed, side by side); Approve (RESERVED, QA_MANAGER, a dialog with a required check) and
// Retire. Approving retires the previous approved version; orders keep their pinned version.
import { Minus, Plus } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useMemo, useState } from 'react';

import { Notice } from '@/components/domain/Notice';
import { ErrorMessage } from '@/components/motion/ShakeOnError';
import { useBreadcrumbs } from '@/components/shell/breadcrumbs';
import { PageHeader } from '@/components/shell/PageHeader';
import { useActiveMembership } from '@/components/shell/useActiveMembership';
import { QueryBoundary } from '@/components/states/QueryBoundary';
import { CardSkeleton } from '@/components/states/Skeletons';
import { Button } from '@/components/ui/button';
import { Card, CardHeader } from '@/components/ui/card';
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
import { useApiQuery } from '@/lib/api/hooks';
import { useErrorText } from '@/lib/api/useErrorText';
import { formatDate } from '@/lib/format/date';
import { notify } from '@/lib/toast';
import { cn } from '@/lib/utils';
import {
  LimitType,
  Requirement,
  type Role,
  type SpecParameterDTO,
  type SpecVersionDTO,
} from '@herbproof/shared';

import { useCatalogCommand, useSpec } from './hooks';
import { limitText, toEditable, toInput, type EditableParam } from './specs';

const CATALOG: readonly Role[] = ['ORG_ADMIN', 'QA_MANAGER'];
const LIMITS = Object.values(LimitType) as LimitType[];
const REQS = Object.values(Requirement) as Requirement[];

export function SpecDetailPage({ specId }: { specId: string }) {
  const q = useSpec({ specId });
  return (
    <QueryBoundary query={q} skeleton={<CardSkeleton lines={8} />}>
      {q.data && <Spec spec={q.data} />}
    </QueryBoundary>
  );
}

function Spec({ spec }: { spec: NonNullable<ReturnType<typeof useSpec>['data']> }) {
  const t = useTranslations('catalog.specs');
  const tShell = useTranslations('shell');
  const tNav = useTranslations('shell.nav.items');
  const tForm = useTranslations('lots.form');
  const tCommon = useTranslations('common');
  const { membership } = useActiveMembership();
  const roles = membership?.roles ?? [];
  const canEdit = roles.some((r) => CATALOG.includes(r));
  const isQa = roles.includes('QA_MANAGER');
  useBreadcrumbs([{ label: tNav('specs'), href: '/app/catalog/specs' }, { label: spec.name }]);

  const versions = useMemo(
    () => [...spec.versions].sort((a, b) => b.version - a.version),
    [spec.versions],
  );
  const [pickedId, setPickedId] = useState<string | null>(null);
  const current =
    versions.find((v) => v.id === pickedId) ??
    versions.find((v) => v.status === 'DRAFT') ??
    versions.find((v) => v.status === 'APPROVED') ??
    versions[0];
  const previous = current ? versions.find((v) => v.version === current.version - 1) : undefined;
  const [comparing, setComparing] = useState(false);
  const hasDraft = versions.some((v) => v.status === 'DRAFT');
  const createDraft = useCatalogCommand('specVersion.createDraft');
  const errorText = useErrorText();

  return (
    <>
      <PageHeader
        kicker={tShell('kicker.organisation')}
        title={spec.name}
        description={
          <>
            <i>{spec.material.botanicalName}</i> · {tForm(spec.form)}
          </>
        }
        actions={
          canEdit && !hasDraft ? (
            <Button
              variant="secondary"
              icon={<Plus aria-hidden />}
              loading={createDraft.isPending}
              onClick={() => {
                createDraft.mutate(
                  { specId: spec.id },
                  {
                    onSuccess: (res) => {
                      setPickedId(res.data.id);
                      notify.success(t('draftCreated', { v: String(res.data.version) }));
                    },
                    onError: (e) => {
                      const { text, code } = errorText(e);
                      notify.error(text, code, tCommon('copyCode'));
                    },
                  },
                );
              }}
            >
              {t('newDraft')}
            </Button>
          ) : undefined
        }
      />

      <div
        className="mb-[16px] flex flex-wrap items-center gap-[8px]"
        role="group"
        aria-label={t('versions')}
      >
        {versions.map((v) => (
          <button
            key={v.id}
            type="button"
            aria-pressed={v.id === current?.id}
            onClick={() => {
              setPickedId(v.id);
              setComparing(false);
            }}
            className={cn(
              'inline-flex h-[30px] items-center gap-[6px] rounded-pill border px-[12px] font-mono text-[12px] pointer-coarse:h-[44px]',
              v.id === current?.id
                ? 'border-fg bg-bg-subtle text-fg'
                : 'border-border text-fg-muted hover:text-fg',
              v.status === 'APPROVED' && 'border-ok-border',
            )}
          >
            v{v.version} · {t(`version.${v.status}`)}
          </button>
        ))}
        {current && previous && (
          <Button
            variant="ghost"
            size="sm"
            aria-pressed={comparing}
            onClick={() => {
              setComparing(!comparing);
            }}
          >
            {t('compare', { from: String(previous.version), to: String(current.version) })}
          </Button>
        )}
      </div>

      {current?.isDemo && (
        <Notice tone="warn" className="mb-[16px]">
          {current.demoLabel ?? t('demo')}
        </Notice>
      )}

      {current && comparing && previous && <Compare a={previous} b={current} />}

      {current &&
        (current.status === 'DRAFT' && canEdit ? (
          <DraftEditor
            key={`${current.id}-${String(current.rowVersion)}`}
            version={current}
            isQa={isQa}
          />
        ) : (
          <ReadOnly version={current} isQa={isQa} />
        ))}
    </>
  );
}

function VersionMeta({ v }: { v: SpecVersionDTO }) {
  const t = useTranslations('catalog.specs');
  return (
    <p className="mb-[12px] font-mono text-[11px] text-fg-muted">
      {v.sourceRef && `${t('source')}: ${v.sourceRef} · `}
      {v.effectiveFrom && `${t('effectiveFrom')} ${formatDate(v.effectiveFrom)}`}
    </p>
  );
}

function ReadOnly({ version, isQa }: { version: SpecVersionDTO; isQa: boolean }) {
  const t = useTranslations('catalog.specs');
  const [retiring, setRetiring] = useState(false);
  return (
    <Card aria-label={t('columns.parameter')}>
      <CardHeader title={`v${String(version.version)}`} />
      <VersionMeta v={version} />
      <ParamTable params={version.parameters} />
      <p className="mt-[12px] text-text-xs text-fg-muted">{t('readOnly')}</p>
      {isQa && version.status === 'APPROVED' && (
        <div className="mt-[12px] flex justify-end">
          <Button
            variant="secondary"
            onClick={() => {
              setRetiring(true);
            }}
          >
            {t('retire')}
          </Button>
        </div>
      )}
      <RetireDialog version={version} open={retiring} onOpenChange={setRetiring} />
    </Card>
  );
}

function ParamTable({ params }: { params: readonly SpecParameterDTO[] }) {
  const t = useTranslations('catalog.specs');
  if (params.length === 0) return <p className="text-text-sm text-fg-muted">{t('noParameters')}</p>;
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[640px] border-collapse text-left text-text-sm">
        <caption className="sr-only">{t('columns.parameter')}</caption>
        <thead>
          <tr className="h-[34px] bg-bg-subtle font-mono text-text-2xs uppercase tracking-[0.08em] text-fg-muted">
            <th scope="col" className="px-[10px] font-normal">
              {t('columns.parameter')}
            </th>
            <th scope="col" className="px-[10px] font-normal">
              {t('columns.code')}
            </th>
            <th scope="col" className="px-[10px] font-normal">
              {t('columns.rule')}
            </th>
            <th scope="col" className="px-[10px] font-normal">
              {t('columns.limit')}
            </th>
            <th scope="col" className="px-[10px] font-normal">
              {t('columns.unit')}
            </th>
            <th scope="col" className="px-[10px] font-normal">
              {t('columns.required')}
            </th>
          </tr>
        </thead>
        <tbody>
          {params.map((p) => (
            <tr key={p.id} className="h-[40px] border-t border-divider">
              <td className="px-[10px]">
                <span className="block text-fg">{p.name}</span>
                <span className="block text-text-xs text-fg-muted">{p.method}</span>
              </td>
              <td className="px-[10px] font-mono text-[12px] text-fg">{p.code}</td>
              <td className="px-[10px] font-mono text-[12px] text-fg-muted">
                {t(`rule.${p.limitType}`)}
              </td>
              <td className="tnum px-[10px] font-mono text-[12px] text-fg">{limitText(p)}</td>
              <td className="px-[10px] font-mono text-[12px] text-fg-muted">{p.unit}</td>
              <td className="px-[10px] text-text-xs text-fg">
                {t(`requirement.${p.requirement}`)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function DraftEditor({ version, isQa }: { version: SpecVersionDTO; isQa: boolean }) {
  const t = useTranslations('catalog.specs');
  const errorText = useErrorText();
  const [rows, setRows] = useState<EditableParam[]>(() => version.parameters.map(toEditable));
  const [error, setError] = useState<string | null>(null);
  const [approving, setApproving] = useState(false);
  const update = useCatalogCommand('specVersion.updateDraft');
  const dirty = JSON.stringify(rows) !== JSON.stringify(version.parameters.map(toEditable));
  const set = (i: number, patch: Partial<EditableParam>) => {
    setRows(rows.map((r, j) => (j === i ? { ...r, ...patch } : r)));
  };

  const save = async () => {
    setError(null);
    try {
      await update.mutateAsync({
        specVersionId: version.id,
        expectedRowVersion: version.rowVersion,
        parameters: rows.map(toInput),
      });
      notify.success(t('saved'));
    } catch (e) {
      setError(errorText(e).text);
    }
  };

  return (
    <Card aria-label={t('columns.parameter')}>
      <CardHeader title={`v${String(version.version)} · ${t('version.DRAFT')}`} />
      <VersionMeta v={version} />
      <ul className="flex flex-col gap-[10px]">
        {rows.map((r, i) => (
          <li
            key={i}
            className="grid grid-cols-2 gap-[8px] border-b border-divider pb-[10px] md:grid-cols-[1.8fr_1.9fr_1.4fr_0.9fr_1.4fr_0.7fr_1fr_auto] md:items-center"
          >
            <Input
              aria-label={t('columns.parameter')}
              placeholder={t('columns.parameter')}
              value={r.name}
              onChange={(e) => {
                set(i, { name: e.target.value });
              }}
            />
            <Input
              aria-label={t('columns.code')}
              placeholder="PB"
              className="font-mono uppercase"
              value={r.code}
              onChange={(e) => {
                set(i, { code: e.target.value.toUpperCase() });
              }}
            />
            <Input
              aria-label={t('columns.method')}
              placeholder={t('columns.method')}
              value={r.method}
              onChange={(e) => {
                set(i, { method: e.target.value });
              }}
            />
            <Select
              value={r.limitType}
              onValueChange={(v) => {
                set(i, { limitType: v as LimitType });
              }}
            >
              <SelectTrigger aria-label={t('columns.rule')} className="w-full font-mono">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {LIMITS.map((l) => (
                  <SelectItem key={l} value={l}>
                    {t(`rule.${l}`)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <span className="flex gap-[6px]">
              {(r.limitType === 'MIN' || r.limitType === 'RANGE') && (
                <Input
                  aria-label={t('limitMin')}
                  placeholder="min"
                  inputMode="decimal"
                  className="tnum font-mono"
                  value={r.min}
                  onChange={(e) => {
                    set(i, { min: e.target.value });
                  }}
                />
              )}
              {(r.limitType === 'MAX' || r.limitType === 'RANGE') && (
                <Input
                  aria-label={t('limitMax')}
                  placeholder="max"
                  inputMode="decimal"
                  className="tnum font-mono"
                  value={r.max}
                  onChange={(e) => {
                    set(i, { max: e.target.value });
                  }}
                />
              )}
            </span>
            <Input
              aria-label={t('columns.unit')}
              placeholder="ppm"
              className="font-mono"
              value={r.unit}
              onChange={(e) => {
                set(i, { unit: e.target.value });
              }}
            />
            <Select
              value={r.requirement}
              onValueChange={(v) => {
                set(i, { requirement: v as Requirement });
              }}
            >
              <SelectTrigger aria-label={t('columns.required')} className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {REQS.map((q) => (
                  <SelectItem key={q} value={q}>
                    {t(`requirement.${q}`)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Button
              size="icon"
              variant="ghost"
              aria-label={t('removeParameter', { code: r.code || String(i + 1) })}
              onClick={() => {
                setRows(rows.filter((_, j) => j !== i));
              }}
            >
              <Minus aria-hidden />
            </Button>
          </li>
        ))}
      </ul>
      {rows.length === 0 && <p className="text-text-sm text-fg-muted">{t('noParameters')}</p>}
      <Button
        variant="ghost"
        size="sm"
        className="mt-[10px]"
        icon={<Plus aria-hidden />}
        disabled={rows.length >= 60}
        onClick={() => {
          setRows([...rows, toEditable(null)]);
        }}
      >
        {t('addParameter')}
      </Button>
      <ErrorMessage>{error}</ErrorMessage>
      <p className="mt-[12px] text-text-xs text-fg-muted">{t('approveNote')}</p>
      <div className="mt-[14px] flex flex-wrap items-center justify-end gap-[10px]">
        {!isQa && <span className="mr-auto text-text-xs text-fg-muted">{t('approverOnly')}</span>}
        <Button
          variant="secondary"
          disabled={!dirty}
          loading={update.isPending}
          onClick={() => void save()}
        >
          {t('saveDraft')}
        </Button>
        {isQa && (
          <Button
            disabled={dirty || rows.length === 0}
            onClick={() => {
              setApproving(true);
            }}
          >
            {t('approve')}
          </Button>
        )}
      </div>
      <ApproveDialog version={version} open={approving} onOpenChange={setApproving} />
    </Card>
  );
}

function ApproveDialog({
  version,
  open,
  onOpenChange,
}: {
  version: SpecVersionDTO;
  open: boolean;
  onOpenChange: (o: boolean) => void;
}) {
  const t = useTranslations('catalog.specs');
  const tCommon = useTranslations('common');
  const errorText = useErrorText();
  const approve = useCatalogCommand('specVersion.approve');
  const [checked, setChecked] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const v = String(version.version);
  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        setChecked(false);
        setError(null);
        onOpenChange(o);
      }}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t('approveTitle', { v })}</DialogTitle>
          <DialogDescription>{t('approveNote')}</DialogDescription>
        </DialogHeader>
        {version.isDemo && <Notice tone="warn">{version.demoLabel ?? t('demo')}</Notice>}
        <label className="flex items-start gap-[10px] text-text-sm text-fg">
          <Checkbox
            checked={checked}
            onCheckedChange={(c) => {
              setChecked(c === true);
            }}
          />
          {t('approveCheck')}
        </label>
        <ErrorMessage>{error}</ErrorMessage>
        <DialogFooter>
          <Button
            variant="secondary"
            onClick={() => {
              onOpenChange(false);
            }}
          >
            {tCommon('cancel')}
          </Button>
          <Button
            disabled={!checked}
            loading={approve.isPending}
            onClick={() => {
              setError(null);
              approve.mutate(
                { specVersionId: version.id },
                {
                  onSuccess: () => {
                    notify.success(t('approved', { v }));
                    onOpenChange(false);
                  },
                  onError: (e) => {
                    setError(errorText(e).text);
                  },
                },
              );
            }}
          >
            {t('approveConfirm', { v })}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function RetireDialog({
  version,
  open,
  onOpenChange,
}: {
  version: SpecVersionDTO;
  open: boolean;
  onOpenChange: (o: boolean) => void;
}) {
  const t = useTranslations('catalog.specs');
  const tCommon = useTranslations('common');
  const errorText = useErrorText();
  const retire = useCatalogCommand('specVersion.retire');
  const [error, setError] = useState<string | null>(null);
  const v = String(version.version);
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t('retireTitle', { v })}</DialogTitle>
          <DialogDescription>{t('retireBody')}</DialogDescription>
        </DialogHeader>
        <ErrorMessage>{error}</ErrorMessage>
        <DialogFooter>
          <Button
            variant="secondary"
            onClick={() => {
              onOpenChange(false);
            }}
          >
            {tCommon('cancel')}
          </Button>
          <Button
            loading={retire.isPending}
            onClick={() => {
              retire.mutate(
                { specVersionId: version.id },
                {
                  onSuccess: () => {
                    notify.success(t('retired', { v }));
                    onOpenChange(false);
                  },
                  onError: (e) => {
                    setError(errorText(e).text);
                  },
                },
              );
            }}
          >
            {t('retire')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function Compare({ a, b }: { a: SpecVersionDTO; b: SpecVersionDTO }) {
  const t = useTranslations('catalog.specs');
  const q = useApiQuery('spec.compare', { versionA: a.id, versionB: b.id });
  const d = q.data;
  const fmt = (v: unknown) =>
    v === null || v === undefined ? '—' : typeof v === 'string' ? v : JSON.stringify(v);
  return (
    <Card
      aria-label={t('compareTitle', { from: String(a.version), to: String(b.version) })}
      className="mb-[16px]"
    >
      <CardHeader title={t('compareTitle', { from: String(a.version), to: String(b.version) })} />
      <QueryBoundary query={q} skeleton={<CardSkeleton lines={3} />}>
        {d &&
          (d.added.length + d.removed.length + d.changed.length === 0 ? (
            <p className="text-text-sm text-fg-muted">{t('diff.none')}</p>
          ) : (
            <div className="grid gap-[16px] md:grid-cols-2">
              <section>
                <h3 className="mb-[6px] font-mono text-[11px] uppercase tracking-[0.08em] text-fg-muted">
                  v{a.version} · {t('diff.removed')}
                </h3>
                <ul className="flex flex-col gap-[4px]">
                  {d.removed.map((p) => (
                    <li
                      key={p.id}
                      className="rounded-sm bg-bad-bg px-[8px] py-[4px] font-mono text-[12px] text-bad-fg line-through"
                    >
                      {p.code} · {limitText(p)} {p.unit}
                    </li>
                  ))}
                  {d.changed.map((c) => (
                    <li
                      key={`${c.code}-${c.field}-a`}
                      className="rounded-sm bg-bg-subtle px-[8px] py-[4px] font-mono text-[12px] text-fg-muted"
                    >
                      {t('diff.field', { code: c.code, field: c.field })}: {fmt(c.from)}
                    </li>
                  ))}
                </ul>
              </section>
              <section>
                <h3 className="mb-[6px] font-mono text-[11px] uppercase tracking-[0.08em] text-fg-muted">
                  v{b.version} · {t('diff.added')} / {t('diff.changed')}
                </h3>
                <ul className="flex flex-col gap-[4px]">
                  {d.added.map((p) => (
                    <li
                      key={p.id}
                      className="rounded-sm bg-ok-bg px-[8px] py-[4px] font-mono text-[12px] text-ok-fg"
                    >
                      + {p.code} · {limitText(p)} {p.unit}
                    </li>
                  ))}
                  {d.changed.map((c) => (
                    <li
                      key={`${c.code}-${c.field}-b`}
                      className="rounded-sm bg-warn-bg px-[8px] py-[4px] font-mono text-[12px] text-warn-fg"
                    >
                      {t('diff.field', { code: c.code, field: c.field })}: {fmt(c.to)}
                    </li>
                  ))}
                </ul>
              </section>
            </div>
          ))}
      </QueryBoundary>
    </Card>
  );
}
