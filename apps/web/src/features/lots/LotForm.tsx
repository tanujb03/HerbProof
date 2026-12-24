'use client';

// Lot create / edit draft (screen 08): form (7 cols: What · How much · Where and when · Evidence ·
// Notes) + sticky label preview with the submit checklist (5 cols); autosave readout next to the
// title (MI-14); sticky footer (Discard draft · Save and close · Submit lot); submit read-back dialog
// with the quantity spelled out (spellKg) → lot.submit → toast → lot detail.
import { useQueryClient } from '@tanstack/react-query';
import { Check, Circle, FileText, ImageIcon, Plus, UploadCloud } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { useCallback, useRef, useState } from 'react';

import { EvidenceBadge } from '@/components/domain/EvidenceBadge';
import { FormField } from '@/components/domain/FormField';
import { MaterialCombobox, materialLabel } from '@/components/domain/MaterialCombobox';
import { QtyInput } from '@/components/domain/QtyInput';
import { FadeUp } from '@/components/motion/FadeUp';
import { NumberRoll } from '@/components/motion/NumberRoll';
import { SaveReadout } from '@/components/motion/SaveReadout';
import { PageHeader } from '@/components/shell/PageHeader';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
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
import { Separator } from '@/components/ui/separator';
import { Textarea } from '@/components/ui/textarea';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { useSites } from '@/features/catalog/hooks';
import { ACCEPT, checkFile, uploadEvidence } from '@/features/evidence/upload';
import { ApiError, apiCommand } from '@/lib/api/client';
import { useApiQuery, useIdempotencyKey } from '@/lib/api/hooks';
import { commandBus } from '@/lib/commandBus';
import { formatClock, formatDate } from '@/lib/format/date';
import { formatKg } from '@/lib/format/qty';
import { getPathname, useRouter } from '@/lib/i18n/navigation';
import { notify } from '@/lib/toast';
import { cn } from '@/lib/utils';
import {
  Form,
  SiteType,
  SPELL_MAX_GRAMS,
  spellKg,
  STATES_AND_UTS,
  todayInIndia,
  type MaterialDTO,
} from '@herbproof/shared';

import {
  gramsOf,
  NOTES_MAX,
  PACKAGE_COUNT_MAX,
  requirements,
  type DraftValues,
  type Requirement,
} from './draft';
import { useDraftAutosave, type SavedLot } from './useDraftAutosave';

const PACKAGE_TYPES = ['BAG', 'SACK', 'DRUM', 'BOX'] as const;

const fileSize = (b: number) =>
  b < 1024
    ? `${String(b)} B`
    : b < 1048576
      ? `${(b / 1024).toFixed(0)} KB`
      : `${(b / 1048576).toFixed(1)} MB`;
const RECENT_KEY = 'hp.recentMaterials';

function readRecent(): string[] {
  try {
    return (JSON.parse(localStorage.getItem(RECENT_KEY) ?? '[]') as string[]).slice(0, 5);
  } catch {
    return [];
  }
}
function pushRecent(id: string) {
  try {
    localStorage.setItem(
      RECENT_KEY,
      JSON.stringify([id, ...readRecent().filter((x) => x !== id)].slice(0, 5)),
    );
  } catch {
    // ignore
  }
}

export interface LotFormProps {
  initialValues: DraftValues;
  initialLot: SavedLot | null;
  initialMaterial: Pick<MaterialDTO, 'id' | 'botanicalName' | 'commonNames' | 'plantPart'> | null;
}

export function LotForm({ initialValues, initialLot, initialMaterial }: LotFormProps) {
  const t = useTranslations('lots.create');
  const tPart = useTranslations('lots.part');
  const tForm = useTranslations('lots.form');
  const tSite = useTranslations('siteType');
  const tCommon = useTranslations('common');
  const tErr = useTranslations('errors');
  const tShell = useTranslations('shell');
  const locale = useLocale();
  const router = useRouter();
  const qc = useQueryClient();
  const [v, setV] = useState<DraftValues>(initialValues);
  const [material, setMaterial] = useState(initialMaterial);
  const [cultivation, setCultivation] = useState<SiteType | null>(null);
  const [showErrors, setShowErrors] = useState(false);
  const [submitOpen, setSubmitOpen] = useState(false);
  const [discardOpen, setDiscardOpen] = useState(false);
  const [siteOpen, setSiteOpen] = useState(false);
  const [busy, setBusy] = useState<null | 'submit' | 'discard' | 'close'>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [discardError, setDiscardError] = useState<string | null>(null);
  // One key per form mount for each write, reused on retry (apps/web CLAUDE.md "Data").
  const [submitKey] = useIdempotencyKey();
  const [discardKey] = useIdempotencyKey();
  const sites = useSites();
  const [recent] = useState(readRecent);

  const set = <K extends keyof DraftValues>(k: K, val: DraftValues[K]) => {
    setV((p) => ({ ...p, [k]: val }));
  };

  const onCreated = useCallback(
    (lot: SavedLot) => {
      // The URL now names the draft, so a refresh resumes it. history.replaceState (Next keeps its
      // router in sync) instead of router.replace: a route change would remount the form mid-typing.
      window.history.replaceState(
        null,
        '',
        getPathname({ href: `/app/lots/${lot.id}/edit`, locale }),
      );
    },
    [locale],
  );
  const autosave = useDraftAutosave(v, initialLot, onCreated);
  const lotId = autosave.lot?.id ?? null;
  const evidence = useApiQuery(
    'evidence.list',
    { linkedType: 'LOT', linkedId: lotId ?? '' },
    { enabled: lotId !== null },
  );

  const req = requirements(v);
  const grams = gramsOf(v.qtyKg);
  const today = todayInIndia();
  const site = sites.data?.items.find((s) => s.id === v.siteId) ?? null;
  const siteChoices = (sites.data?.items ?? []).filter(
    (s) => !cultivation || s.type === cultivation,
  );
  const err = (k: Requirement | 'form'): string | null => {
    if (!showErrors) return null;
    if (k === 'form') return v.form ? null : t('errors.form');
    return req[k] ? null : t(`errors.${k}`);
  };
  const missing = (Object.keys(req) as Requirement[]).filter((k) => !req[k]);
  const futureDate = v.harvestDate !== '' && v.harvestDate > today;

  async function openSubmit() {
    setShowErrors(true);
    if (missing.length || !v.form || futureDate) {
      document.getElementById('lot-error-summary')?.focus();
      return;
    }
    const saved = await autosave.flush();
    if (saved) {
      setSubmitError(null);
      setSubmitOpen(true);
    }
  }

  async function submit() {
    const saved = await autosave.flush();
    if (!saved || !v.materialId || !v.siteId || grams === null) return;
    setBusy('submit');
    setSubmitError(null);
    try {
      const { data, receipt } = await apiCommand(
        'lot.submit',
        {
          lotId: saved.id,
          expectedRowVersion: saved.rowVersion,
          qtyKg: v.qtyKg.trim(),
          materialId: v.materialId,
          siteId: v.siteId,
          harvestDate: v.harvestDate,
        },
        { idempotencyKey: submitKey },
      );
      commandBus.emit({ name: 'lot.submit', receipt });
      await Promise.all(
        ['lot.list', 'lot.get', 'mywork.queue'].map((q) => qc.invalidateQueries({ queryKey: [q] })),
      );
      const code = data.code ?? data.id;
      notify.success(t('submitted', { code }));
      router.push(`/app/lots/${encodeURIComponent(code)}`);
    } catch (e) {
      setSubmitError(
        e instanceof ApiError && tErr.has(e.code as 'E_VALIDATION')
          ? tErr(e.code as 'E_VALIDATION')
          : tErr('E_INTERNAL'),
      );
    } finally {
      setBusy(null);
    }
  }

  async function discard() {
    setBusy('discard');
    setDiscardError(null);
    try {
      // A first save may still be creating the draft: wait for it, then discard what it made.
      const saved = await autosave.settle();
      if (saved) {
        const { receipt } = await apiCommand(
          'lot.discardDraft',
          { lotId: saved.id },
          { idempotencyKey: discardKey },
        );
        commandBus.emit({ name: 'lot.discardDraft', receipt });
        await qc.invalidateQueries({ queryKey: ['lot.list'] });
      }
      router.push('/app/lots');
    } catch (e) {
      setDiscardError(
        e instanceof ApiError && tErr.has(e.code as 'E_VALIDATION')
          ? tErr(e.code as 'E_VALIDATION')
          : tErr('E_INTERNAL'),
      );
    } finally {
      setBusy(null);
    }
  }

  async function saveAndClose() {
    setBusy('close');
    const saved = await autosave.flush();
    setBusy(null);
    if (saved || !lotId) router.push('/app/lots');
  }

  const materialName = material ? materialLabel(material) : null;

  return (
    <div>
      <PageHeader
        kicker={tShell('kicker.inventory')}
        title={lotId ? t('titleEdit') : t('titleNew')}
        description={
          autosave.state === 'idle' && !lotId ? (
            <span className="font-mono text-[11px]">{t('autosave.idle')}</span>
          ) : (
            <SaveReadout
              state={autosave.state}
              savingLabel={t('autosave.saving')}
              savedLabel={t('autosave.saved', {
                time: autosave.savedAt ? formatClock(autosave.savedAt) : '',
              })}
              failedLabel={t('autosave.failed')}
              onRetry={() => void autosave.flush()}
            />
          )
        }
      />

      {showErrors && (missing.length > 0 || !v.form || futureDate) && (
        <div
          id="lot-error-summary"
          tabIndex={-1}
          role="alert"
          className="mb-[16px] rounded-md border border-bad-border bg-bad-bg px-[16px] py-[12px] text-text-sm text-fg focus:outline-none"
        >
          <p className="font-medium">{t('errorSummary')}</p>
          <ul className="mt-[4px] list-disc pl-[20px]">
            {!req.material && <li>{t('errors.material')}</li>}
            {!v.form && <li>{t('errors.form')}</li>}
            {missing
              .filter((k) => k !== 'material')
              .map((k) => (
                <li key={k}>{t(`errors.${k}`)}</li>
              ))}
            {futureDate && <li>{t('futureDate')}</li>}
          </ul>
        </div>
      )}

      <div className="grid gap-[24px] lg:grid-cols-12">
        <Card className="lg:col-span-7">
          {/* 1 · What */}
          <FadeUp index={0}>
            <Section title={t('sections.what')}>
              <FormField
                label={t('fields.material')}
                required
                error={err('material')}
                valid={req.material}
              >
                {(a11y) => (
                  <MaterialCombobox
                    {...a11y}
                    value={v.materialId}
                    selectedLabel={materialName}
                    onChange={(id, m) => {
                      set('materialId', id);
                      if (m) setMaterial(m);
                      if (id) pushRecent(id);
                    }}
                    placeholder={t('materialPlaceholder')}
                    searchPlaceholder={t('materialPlaceholder')}
                    emptyText="—"
                    pinned={recent}
                    pinnedLabel={t('recentlyUsed')}
                  />
                )}
              </FormField>
              <div className="grid gap-[16px] sm:grid-cols-2">
                <FormField label={t('fields.plantPart')} hint={t('partFromMaterial')}>
                  {(a11y) => (
                    <Input
                      {...a11y}
                      readOnly
                      value={material ? tPart(material.plantPart) : ''}
                      placeholder="—"
                    />
                  )}
                </FormField>
                <FormField
                  label={t('fields.form')}
                  required
                  error={err('form')}
                  valid={v.form !== ''}
                >
                  {(a11y) => (
                    <Select
                      value={v.form}
                      onValueChange={(x) => {
                        set('form', x as Form);
                      }}
                    >
                      <SelectTrigger {...a11y} className="w-full">
                        <SelectValue placeholder={t('formPlaceholder')} />
                      </SelectTrigger>
                      <SelectContent>
                        {Object.values(Form).map((f) => (
                          <SelectItem key={f} value={f}>
                            {tForm(f)}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                </FormField>
              </div>
              <FormField label={t('fields.cultivation')} hint={t('cultivationHint')}>
                {() => (
                  <div
                    role="radiogroup"
                    aria-label={t('fields.cultivation')}
                    className="inline-flex rounded-md border border-border bg-bg-card p-[2px]"
                  >
                    {Object.values(SiteType).map((k) => {
                      const on = (site?.type ?? cultivation) === k;
                      return (
                        <button
                          key={k}
                          type="button"
                          role="radio"
                          aria-checked={on}
                          onClick={() => {
                            setCultivation(on ? null : k);
                            if (site && site.type !== k) set('siteId', null);
                          }}
                          className={cn(
                            'h-[30px] rounded-sm px-[12px] text-text-sm transition-colors duration-[var(--dur-1)]',
                            on ? 'bg-fg text-bg-canvas' : 'text-fg-muted hover:text-fg',
                          )}
                        >
                          {tSite(k)}
                        </button>
                      );
                    })}
                  </div>
                )}
              </FormField>
            </Section>
          </FadeUp>
          <Separator className="my-[20px]" />
          {/* 2 · How much */}
          <FadeUp index={1}>
            <Section title={t('sections.howMuch')}>
              <FormField
                label={t('fields.quantity')}
                required
                error={err('quantity')}
                valid={req.quantity}
              >
                {(a11y) => (
                  <QtyInput
                    id={a11y.id}
                    aria-describedby={a11y['aria-describedby']}
                    value={v.qtyKg}
                    onChange={(kg) => {
                      set('qtyKg', kg);
                    }}
                  />
                )}
              </FormField>
              <div className="grid gap-[16px] sm:grid-cols-2">
                <FormField label={t('fields.packageCount')} hint={t('optional')}>
                  {(a11y) => (
                    <Input
                      {...a11y}
                      inputMode="numeric"
                      value={v.packageCount}
                      onChange={(e) => {
                        {
                          // Digits only, capped at the schema's maximum.
                          const digits = e.target.value.replace(/\D/g, '').slice(0, 6);
                          set(
                            'packageCount',
                            digits && Number(digits) > PACKAGE_COUNT_MAX
                              ? String(PACKAGE_COUNT_MAX)
                              : digits,
                          );
                        }
                      }}
                      className="tnum font-mono"
                    />
                  )}
                </FormField>
                <FormField label={t('fields.packageType')} hint={t('optional')}>
                  {(a11y) => (
                    <Select
                      value={v.packageType}
                      onValueChange={(x) => {
                        set('packageType', x);
                      }}
                    >
                      <SelectTrigger {...a11y} className="w-full">
                        <SelectValue placeholder={t('packageTypePlaceholder')} />
                      </SelectTrigger>
                      <SelectContent>
                        {PACKAGE_TYPES.map((p) => (
                          <SelectItem key={p} value={p}>
                            {t(`packageType.${p}`)}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                </FormField>
              </div>
            </Section>
          </FadeUp>
          <Separator className="my-[20px]" />
          {/* 3 · Where and when */}
          <FadeUp index={2}>
            <Section title={t('sections.whereWhen')}>
              <FormField
                label={t('fields.site')}
                required
                error={err('site')}
                valid={req.site}
                aside={
                  <Button
                    type="button"
                    variant="link"
                    size="sm"
                    className="mb-[6px] text-text-xs"
                    onClick={() => {
                      setSiteOpen(true);
                    }}
                  >
                    <Plus aria-hidden className="size-[12px]" /> {t('addSite')}
                  </Button>
                }
              >
                {(a11y) => (
                  <Select
                    value={v.siteId ?? ''}
                    onValueChange={(x) => {
                      set('siteId', x);
                    }}
                  >
                    <SelectTrigger {...a11y} className="w-full">
                      <SelectValue placeholder={t('sitePlaceholder')} />
                    </SelectTrigger>
                    <SelectContent>
                      {siteChoices.map((s) => (
                        <SelectItem key={s.id} value={s.id}>
                          {s.name} · {s.district}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              </FormField>
              <div className="grid gap-[16px] sm:grid-cols-2">
                <FormField
                  label={t('fields.collectionDate')}
                  required
                  error={futureDate ? t('futureDate') : err('date')}
                  valid={req.date && !futureDate}
                >
                  {(a11y) => (
                    <Input
                      {...a11y}
                      type="date"
                      max={today}
                      value={v.harvestDate}
                      onChange={(e) => {
                        set('harvestDate', e.target.value);
                      }}
                      className="tnum font-mono"
                    />
                  )}
                </FormField>
                <FormField
                  label={
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <span className="cursor-help underline decoration-dotted underline-offset-[3px]">
                          {t('fields.collectors')}
                        </span>
                      </TooltipTrigger>
                      <TooltipContent>{t('collectorsHint')}</TooltipContent>
                    </Tooltip>
                  }
                  hint={t('optional')}
                >
                  {(a11y) => (
                    <Input
                      {...a11y}
                      value={v.collectors}
                      placeholder={t('collectorsPlaceholder')}
                      onChange={(e) => {
                        set('collectors', e.target.value);
                      }}
                    />
                  )}
                </FormField>
              </div>
            </Section>
          </FadeUp>
          <Separator className="my-[20px]" />
          {/* 4 · Evidence */}
          <FadeUp index={3}>
            <Section title={t('sections.evidence')}>
              <EvidenceDrop
                lotId={lotId}
                items={evidence.data?.items ?? []}
                onUploaded={() => void evidence.refetch()}
              />
            </Section>
          </FadeUp>
          <Separator className="my-[20px]" />
          {/* 5 · Notes */}
          <FadeUp index={4}>
            <Section title={t('sections.notes')}>
              <FormField
                label={t('fields.notes')}
                hint={
                  <span className="ml-auto font-mono text-[11px] tnum">
                    {t('notesCounter', { used: String(v.notes.length), max: String(NOTES_MAX) })}
                  </span>
                }
              >
                {(a11y) => (
                  <Textarea
                    {...a11y}
                    rows={4}
                    maxLength={NOTES_MAX}
                    value={v.notes}
                    onChange={(e) => {
                      set('notes', e.target.value);
                    }}
                  />
                )}
              </FormField>
            </Section>
          </FadeUp>
        </Card>

        {/* Sticky label preview */}
        <aside className="lg:col-span-5">
          <div className="flex flex-col gap-[16px] lg:sticky lg:top-[80px]">
            <Card aria-label={t('preview.label')}>
              <p className="mb-[12px] font-mono text-[11px] uppercase tracking-[0.08em] text-fg-muted">
                {t('preview.label')}
              </p>
              <div className="flex items-center gap-[10px]">
                <span
                  aria-hidden
                  className="size-[28px] shrink-0 rounded-sm bg-[image:var(--resin-highlight),var(--resin-gradient)]"
                />
                <div>
                  <p className="font-mono text-[18px] font-medium text-fg">DRAFT</p>
                  <p className="text-text-xs text-fg-muted">{t('preview.codePending')}</p>
                </div>
              </div>
              <dl className="mt-[16px] flex flex-col gap-[10px]">
                <div>
                  <dt className="sr-only">{t('fields.material')}</dt>
                  <dd className="text-text-md font-medium text-fg">{materialName ?? '—'}</dd>
                  {material && (
                    <dd className="text-text-xs text-fg-muted">
                      <i>{material.botanicalName}</i> · {tPart(material.plantPart)}
                      {v.form ? ` · ${tForm(v.form)}` : ''}
                    </dd>
                  )}
                </div>
                <div>
                  <dt className="sr-only">{t('fields.quantity')}</dt>
                  <dd className="tnum font-mono text-text-num-lg text-fg">
                    {grams !== null ? (
                      <NumberRoll value={formatKg(grams).replace(' kg', '')} />
                    ) : (
                      '0.000'
                    )}
                    <span className="ml-[4px] text-text-sm text-fg-muted">kg</span>
                  </dd>
                </div>
                <div className="flex flex-wrap gap-x-[16px] gap-y-[4px] text-text-sm text-fg">
                  <span>{site ? `${site.name} · ${site.district}` : '—'}</span>
                  <span className="font-mono text-[12px] text-fg-muted">
                    {v.harvestDate ? formatDate(v.harvestDate) : '—'}
                  </span>
                </div>
                <div className="flex flex-wrap gap-[6px]">
                  <EvidenceBadge kind="DECLARED" />
                </div>
              </dl>
            </Card>
            <Card>
              <p className="mb-[8px] text-text-sm font-medium text-fg">
                {t('preview.requirements')}
              </p>
              <ul className="flex flex-col gap-[6px]">
                {(['material', 'quantity', 'site', 'date'] as const).map((k) => (
                  <li
                    key={k}
                    className={cn(
                      'flex items-center gap-[8px] text-text-sm',
                      req[k] ? 'text-fg' : 'text-fg-muted',
                    )}
                  >
                    {req[k] ? (
                      <Check aria-hidden className="size-[16px] text-ok-fg" />
                    ) : (
                      <Circle aria-hidden className="size-[16px]" />
                    )}
                    {t(
                      `preview.req${k[0]?.toUpperCase() ?? ''}${k.slice(1)}` as 'preview.reqMaterial',
                    )}
                    <span className="sr-only">{req[k] ? '✓' : ''}</span>
                  </li>
                ))}
              </ul>
            </Card>
          </div>
        </aside>
      </div>

      {/* Sticky action bar (shell §5): it rides above the Copilot bar (bottom 20 + 56 px + 12 px gap),
          never under it. Under 768 px it sits at the end of the form: the bottom nav and the Copilot
          bar own the bottom of a phone screen. */}
      <div className="z-[15] mt-[24px] rounded-md border border-border bg-bg-card shadow-2 md:sticky md:bottom-[88px]">
        <div className="flex h-[64px] items-center gap-[8px] px-[16px]">
          <Button
            variant="ghost"
            className="text-bad-fg"
            onClick={() => {
              setDiscardOpen(true);
            }}
          >
            {t('discard')}
          </Button>
          <span className="flex-1" />
          <Button
            variant="secondary"
            loading={busy === 'close'}
            onClick={() => void saveAndClose()}
          >
            {t('saveClose')}
          </Button>
          <Button onClick={() => void openSubmit()}>{t('submit')}</Button>
        </div>
      </div>

      {/* Submit read-back */}
      <Dialog open={submitOpen} onOpenChange={setSubmitOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t('submitDialog.title')}</DialogTitle>
            <DialogDescription>{t('submitDialog.warning')}</DialogDescription>
          </DialogHeader>
          <dl className="grid grid-cols-[auto_1fr] gap-x-[16px] gap-y-[8px] text-text-sm">
            <dt className="text-fg-muted">{t('readback.material')}</dt>
            <dd className="text-fg">
              {materialName} <i className="text-fg-muted">{material?.botanicalName}</i>
            </dd>
            <dt className="text-fg-muted">{t('readback.part')}</dt>
            <dd className="text-fg">{material ? tPart(material.plantPart) : '—'}</dd>
            <dt className="text-fg-muted">{t('readback.form')}</dt>
            <dd className="text-fg">{v.form ? tForm(v.form) : '—'}</dd>
            <dt className="text-fg-muted">{t('readback.quantity')}</dt>
            <dd className="font-medium text-fg">
              {grams !== null
                ? grams <= SPELL_MAX_GRAMS
                  ? t('readback.qty', { qty: formatKg(grams), words: spellKg(grams, locale) })
                  : formatKg(grams)
                : '—'}
            </dd>
            <dt className="text-fg-muted">{t('readback.site')}</dt>
            <dd className="text-fg">
              {site ? `${site.name} · ${site.district}, ${site.state}` : '—'}
            </dd>
            <dt className="text-fg-muted">{t('readback.date')}</dt>
            <dd className="text-fg">{v.harvestDate ? formatDate(v.harvestDate) : '—'}</dd>
          </dl>
          {submitError && (
            <p role="alert" className="text-text-sm text-bad-fg">
              {submitError}
            </p>
          )}
          <DialogFooter>
            <Button
              variant="secondary"
              onClick={() => {
                setSubmitOpen(false);
              }}
            >
              {t('submitDialog.back')}
            </Button>
            <Button loading={busy === 'submit'} onClick={() => void submit()}>
              {t('submitDialog.confirm')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Discard confirm */}
      <Dialog open={discardOpen} onOpenChange={setDiscardOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t('discardConfirm.title')}</DialogTitle>
            <DialogDescription>{t('discardConfirm.body')}</DialogDescription>
          </DialogHeader>
          {discardError && (
            <p role="alert" className="text-text-sm text-bad-fg">
              {discardError}
            </p>
          )}
          <DialogFooter>
            <Button
              variant="secondary"
              onClick={() => {
                setDiscardOpen(false);
              }}
            >
              {t('discardConfirm.cancel')}
            </Button>
            <Button variant="danger" loading={busy === 'discard'} onClick={() => void discard()}>
              {t('discardConfirm.confirm')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AddSiteDialog
        open={siteOpen}
        onOpenChange={setSiteOpen}
        defaultType={cultivation}
        onCreated={(id) => {
          set('siteId', id);
        }}
        cancelLabel={tCommon('cancel')}
      />
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-[16px]">
      <h2 className="text-text-md font-semibold text-fg">{title}</h2>
      {children}
    </section>
  );
}

function EvidenceDrop({
  lotId,
  items,
  onUploaded,
}: {
  lotId: string | null;
  items: { id: string; fileName: string; mime: string; sizeBytes: number; superseded: boolean }[];
  onUploaded: () => void;
}) {
  const t = useTranslations('lots.create');
  const tErr = useTranslations('errors');
  const input = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);
  const [problems, setProblems] = useState<string[]>([]);
  const [uploading, setUploading] = useState<string | null>(null);

  async function take(files: FileList | null) {
    if (!files || !lotId) return;
    const issues: string[] = [];
    for (const f of Array.from(files)) {
      const p = checkFile(f);
      if (p) {
        issues.push(
          p === 'tooLarge' ? t('fileTooLarge', { name: f.name }) : t('fileType', { name: f.name }),
        );
        continue;
      }
      setUploading(f.name);
      try {
        await uploadEvidence(f, { linkedType: 'LOT', linkedId: lotId });
      } catch (e) {
        issues.push(
          e instanceof ApiError && tErr.has(e.code as 'E_VALIDATION')
            ? `${f.name}: ${tErr(e.code as 'E_VALIDATION')}`
            : f.name,
        );
      }
    }
    setUploading(null);
    setProblems(issues);
    onUploaded();
  }

  const disabled = lotId === null;
  return (
    <div className="flex flex-col gap-[8px]">
      <button
        type="button"
        disabled={disabled}
        onClick={() => input.current?.click()}
        onDragOver={(e) => {
          e.preventDefault();
          if (!disabled) setOver(true);
        }}
        onDragLeave={() => {
          setOver(false);
        }}
        onDrop={(e) => {
          e.preventDefault();
          setOver(false);
          void take(e.dataTransfer.files);
        }}
        className={cn(
          'flex h-[120px] flex-col items-center justify-center gap-[6px] rounded-md border-[1.5px] border-dashed border-border text-text-sm text-fg-muted transition-colors duration-[var(--dur-1)]',
          !disabled && 'hover:border-fg hover:text-fg',
          over && 'border-lime bg-ok-bg text-fg',
          disabled && 'cursor-not-allowed opacity-60',
        )}
      >
        <UploadCloud aria-hidden className="size-[24px]" />
        <span>
          {disabled
            ? t('evidenceAfterSave')
            : uploading
              ? t('uploading', { name: uploading })
              : t('dropzone')}
        </span>
        <span className="text-text-xs">{t('dropzoneLimits')}</span>
      </button>
      <input
        ref={input}
        type="file"
        accept={ACCEPT}
        multiple
        hidden
        onChange={(e) => {
          void take(e.target.files);
          e.target.value = '';
        }}
      />
      {problems.map((p) => (
        <p key={p} role="alert" className="text-text-xs text-bad-fg">
          {p}
        </p>
      ))}
      {items.length > 0 && (
        // One card level (shell §5): a divided list, no second bordered box inside the form card.
        <ul className="flex flex-col divide-y divide-divider border-y border-divider">
          {items
            .filter((i) => !i.superseded)
            .map((i) => (
              <li key={i.id} className="flex items-center gap-[10px] px-[12px] py-[8px]">
                {i.mime === 'application/pdf' ? (
                  <FileText aria-hidden className="size-[16px] text-fg-muted" />
                ) : (
                  <ImageIcon aria-hidden className="size-[16px] text-fg-muted" />
                )}
                <span className="min-w-0 flex-1 truncate text-text-sm text-fg">{i.fileName}</span>
                <span className="font-mono text-[11px] text-fg-muted tnum">
                  {fileSize(i.sizeBytes)}
                </span>
                <EvidenceBadge kind="DECLARED" />
              </li>
            ))}
        </ul>
      )}
    </div>
  );
}

function AddSiteDialog({
  open,
  onOpenChange,
  defaultType,
  onCreated,
  cancelLabel,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  defaultType: SiteType | null;
  onCreated: (id: string) => void;
  cancelLabel: string;
}) {
  const t = useTranslations('lots.create');
  const tOn = useTranslations('onboarding.site');
  const tSite = useTranslations('siteType');
  const tAuthErr = useTranslations('auth.errors');
  const tErr = useTranslations('errors');
  const [siteKey, rotateSiteKey] = useIdempotencyKey();
  const qc = useQueryClient();
  const [name, setName] = useState('');
  const [type, setType] = useState<SiteType | ''>(defaultType ?? '');
  const [district, setDistrict] = useState('');
  const [state, setState] = useState('');
  const [touched, setTouched] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const missing = (x: string) => (touched && !x.trim() ? tAuthErr('required') : null);

  async function save() {
    setTouched(true);
    const st = STATES_AND_UTS.find((s) => s === state);
    if (!name.trim() || !type || !district.trim() || !st) return;
    setBusy(true);
    setError(null);
    try {
      const { data, receipt } = await apiCommand(
        'site.create',
        { name: name.trim(), type, district: district.trim(), state: st },
        { idempotencyKey: siteKey },
      );
      commandBus.emit({ name: 'site.create', receipt });
      await qc.invalidateQueries({ queryKey: ['site.list'] });
      rotateSiteKey();
      onCreated(data.id);
      onOpenChange(false);
      setName('');
      setDistrict('');
      setTouched(false);
    } catch (e) {
      setError(
        e instanceof ApiError && tErr.has(e.code as 'E_VALIDATION')
          ? tErr(e.code as 'E_VALIDATION')
          : tAuthErr('generic'),
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t('addSiteDialog.title')}</DialogTitle>
          <DialogDescription className="sr-only">{t('addSiteDialog.title')}</DialogDescription>
        </DialogHeader>
        <div className="flex flex-col gap-[12px]">
          <FormField label={tOn('name')} required error={missing(name)}>
            {(a11y) => (
              <Input
                {...a11y}
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                }}
              />
            )}
          </FormField>
          <FormField label={tOn('type')} required error={missing(type)}>
            {(a11y) => (
              <Select
                value={type}
                onValueChange={(x) => {
                  setType(x as SiteType);
                }}
              >
                <SelectTrigger {...a11y} className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {Object.values(SiteType).map((k) => (
                    <SelectItem key={k} value={k}>
                      {tSite(k)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          </FormField>
          <div className="grid gap-[12px] sm:grid-cols-2">
            <FormField label={tOn('district')} required error={missing(district)}>
              {(a11y) => (
                <Input
                  {...a11y}
                  value={district}
                  onChange={(e) => {
                    setDistrict(e.target.value);
                  }}
                />
              )}
            </FormField>
            <FormField label={tOn('state')} required error={missing(state)}>
              {(a11y) => (
                <Select value={state} onValueChange={setState}>
                  <SelectTrigger {...a11y} className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {STATES_AND_UTS.map((s) => (
                      <SelectItem key={s} value={s}>
                        {s}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            </FormField>
          </div>
          {error && (
            <p role="alert" className="text-text-sm text-bad-fg">
              {error}
            </p>
          )}
        </div>
        <DialogFooter>
          <Button
            variant="secondary"
            onClick={() => {
              onOpenChange(false);
            }}
          >
            {cancelLabel}
          </Button>
          <Button loading={busy} onClick={() => void save()}>
            {t('addSiteDialog.save')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
