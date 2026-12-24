'use client';

// Operations (screens 10–12, `/app/operations/new?type=merge|split|process`): one card per type.
// Pickers list usable lots only (ACTIVE, held by the active org, not recalled: R1, R6). The
// MassBalanceBar sits right above submit and gates it (BALANCED only, R2, judged by the shared
// `checkBalance`). Quantities are kg text in, integer grams out (QtyInput); the payload sends kg
// strings the API turns into grams. One Idempotency-Key per form mount (useCommand). Server errors
// map to the place they belong: E_MASS_BALANCE → the balance bar, E_LOT_NOT_USABLE / E_NOT_HOLDER
// → the picker row of that lot. From 1280 px a sticky right-hand preview (the lot form's label
// preview card + "To submit" checklist) shows the output label (quantity and form) as it will be.
import { Minus, Plus, X } from 'lucide-react';
import { useSearchParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useMemo, useState, type ReactNode } from 'react';

import { ChecklistCard, type ChecklistItem } from '@/components/domain/ChecklistCard';
import { FormField } from '@/components/domain/FormField';
import { LabelPreview } from '@/components/domain/LabelPreview';
import { LotPicker, lotName } from '@/components/domain/LotPicker';
import {
  MassBalanceBar,
  type BalanceLine,
  type BalanceStatus,
} from '@/components/domain/MassBalanceBar';
import { kgText, parseQty } from '@/components/domain/qty';
import { QtyInput } from '@/components/domain/QtyInput';
import { Readout } from '@/components/domain/Readout';
import { SpecimenChip } from '@/components/domain/SpecimenChip';
import { FadeUp } from '@/components/motion/FadeUp';
import { ErrorMessage, ShakeOnError } from '@/components/motion/ShakeOnError';
import { PageHeader } from '@/components/shell/PageHeader';
import { useActiveMembership } from '@/components/shell/useActiveMembership';
import { Button } from '@/components/ui/button';
import { Card, SectionHeader } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { ApiError } from '@/lib/api/client';
import { useErrorText } from '@/lib/api/useErrorText';
import { formatKg } from '@/lib/format/qty';
import { usePathname, useRouter } from '@/lib/i18n/navigation';
import { notify } from '@/lib/toast';
import { cn } from '@/lib/utils';
import {
  checkBalance,
  Form,
  LossCategory,
  ProcessStep,
  type LotView,
  type OperationResultDTO,
  type Role,
} from '@herbproof/shared';

import { useOperation } from './hooks';
import { sameKind, useUsableLots } from './usableLots';

import type { Commands } from '@/lib/api/registry';

export type OpType = 'merge' | 'split' | 'process';
export const OP_ROLES: Record<OpType, readonly Role[]> = {
  merge: ['PROCESSOR', 'QA_MANAGER'],
  split: ['COLLECTOR', 'PROCESSOR', 'QA_MANAGER'],
  process: ['PROCESSOR'],
};
const TYPES: OpType[] = ['merge', 'split', 'process'];
const MAX_SPLIT = 10;
const MAX_LOSSES = 10;
/** Transit losses belong to receipts, not to processing. */
const PROCESS_LOSSES = (Object.values(LossCategory) as LossCategory[]).filter(
  (c) => c !== 'TRANSIT_DAMAGE' && c !== 'TRANSIT_SHORTAGE',
);
const FORMS = Object.values(Form) as Form[];
const STEPS = Object.values(ProcessStep) as ProcessStep[];

const grams = (kg: string): bigint | null => parseQty(kg, 'kg').grams;
const gramsOf = (l: LotView) => BigInt(l.qtyG);
const lotKey = (l: LotView) => l.code ?? l.id;

/** Lots named in the URL (`lots=CODE,CODE` or `lot=CODE`), resolved against the usable ones. */
function fromUrl(param: string | null, lots: readonly LotView[]): LotView[] {
  if (!param) return [];
  const keys = param.split(',').filter(Boolean);
  return keys.flatMap((k) => lots.filter((l) => l.code === k || l.id === k)).slice(0, 20);
}

export function OperationsPage() {
  const t = useTranslations('ops');
  const tShell = useTranslations('shell');
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const { membership } = useActiveMembership();
  const roles = membership?.roles ?? [];
  const allowed = TYPES.filter((ty) => OP_ROLES[ty].some((r) => roles.includes(r)));
  const asked = params.get('type') as OpType | null;
  const type: OpType | null =
    asked && allowed.includes(asked) ? asked : (allowed[0] ?? (membership ? null : asked));

  return (
    <>
      <PageHeader
        kicker={tShell('kicker.processing')}
        title={t('page.title')}
        description={t('page.description')}
      />
      {allowed.length > 1 && type && (
        <Tabs
          value={type}
          onValueChange={(v) => {
            router.replace(`${pathname}?type=${v}`, { scroll: false });
          }}
          className="mb-[16px]"
        >
          <TabsList aria-label={t('page.typeLabel')}>
            {allowed.map((ty) => (
              <TabsTrigger key={ty} value={ty}>
                {t(`titles.${ty}`)}
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>
      )}
      {membership && allowed.length === 0 ? (
        <Card className="max-w-[640px]">
          <p className="text-text-sm text-fg-muted">{t('page.noRole')}</p>
        </Card>
      ) : type === 'merge' ? (
        <MergeForm key="merge" preset={params.get('lots')} />
      ) : type === 'split' ? (
        <SplitForm key="split" preset={params.get('lot') ?? params.get('lots')} />
      ) : type === 'process' ? (
        <ProcessForm key="process" preset={params.get('lot') ?? params.get('lots')} />
      ) : null}
    </>
  );
}

// ── Shared pieces ──

type RowErrors = Record<string, string>;

function useSubmit<N extends 'operation.merge' | 'operation.split' | 'operation.process'>(
  name: N,
  navigateTo: (out: OperationResultDTO) => string,
) {
  const t = useTranslations('ops.shared');
  const tc = useTranslations('common');
  const errorText = useErrorText();
  const router = useRouter();
  const cmd = useOperation(name);
  const [rowErrors, setRowErrors] = useState<RowErrors>({});
  const [balanceError, setBalanceError] = useState<string | null>(null);

  const run = cmd.mutateAsync as (v: Commands[N]['input']) => Promise<{ data: unknown }>;
  const submit = async (input: Commands[N]['input']) => {
    setRowErrors({});
    setBalanceError(null);
    try {
      const res = await run(input);
      const out = res.data as OperationResultDTO;
      notify.success(t('created', { code: out.outputs.map((o) => o.code).join(', ') }));
      router.push(navigateTo(out));
    } catch (e) {
      const { text, code } = errorText(e);
      const details = e instanceof ApiError ? (e.details as { lotId?: string } | null) : null;
      if (code === 'E_MASS_BALANCE') setBalanceError(text);
      else if ((code === 'E_LOT_NOT_USABLE' || code === 'E_NOT_HOLDER') && details?.lotId)
        setRowErrors({ [details.lotId]: text });
      else notify.error(text, code, tc('copyCode'));
    }
  };
  return { submit, pending: cmd.isPending, rowErrors, balanceError };
}

/** Balance bar + the exact warn copy + the submit button (the bar sits directly above it). */
function BalanceFooter({
  inG,
  lines,
  ready,
  pending,
  serverError,
  label,
  onSubmit,
}: {
  inG: bigint;
  lines: readonly BalanceLine[];
  ready: boolean;
  pending: boolean;
  serverError: string | null;
  label: string;
  onSubmit: () => void;
}) {
  const t = useTranslations('ops.shared');
  const [status, setStatus] = useState<BalanceStatus>({ state: 'BALANCED', diffG: 0n });
  const balanced = status.state === 'BALANCED';
  return (
    <div className="mt-[20px] flex flex-col gap-[10px]">
      {inG > 0n ? (
        <MassBalanceBar inG={inG} outputs={lines} onStatusChange={setStatus} />
      ) : (
        <p className="rounded-md border border-dashed border-border px-[16px] py-[18px] text-center text-text-sm text-fg-muted">
          {t('balanceEmpty')}
        </p>
      )}
      {inG > 0n && !balanced && (
        <p aria-live="polite" className="text-text-sm text-warn-fg">
          {t('imbalance', { kg: kgText(status.diffG) })}
        </p>
      )}
      <ErrorMessage>{serverError}</ErrorMessage>
      <Button
        className="w-full"
        disabled={inG === 0n || !balanced || !ready}
        loading={pending}
        onClick={onSubmit}
      >
        {label}
      </Button>
    </div>
  );
}

function LotRow({
  lot,
  holder,
  error,
  onRemove,
  children,
}: {
  lot: LotView;
  holder: string;
  error?: string;
  onRemove?: () => void;
  children?: ReactNode;
}) {
  const t = useTranslations('ops.shared');
  return (
    <li className="flex flex-col gap-[4px] border-b border-divider py-[10px] last:border-b-0">
      <ShakeOnError error={error ?? null}>
        <div className="flex flex-wrap items-center gap-x-[12px] gap-y-[8px]">
          <SpecimenChip code={lotKey(lot)} href={null} />
          <span
            className={cn(
              'min-w-0 flex-1 truncate text-text-xs text-fg-muted',
              children !== undefined && 'max-sm:hidden',
            )}
          >
            {lotName(lot)} · {holder}
          </span>
          {children ?? (
            <span className="shrink-0 font-mono text-[12px] text-fg tnum">
              {formatKg(lot.qtyG)}
            </span>
          )}
          {onRemove && (
            <Button
              size="icon"
              variant="ghost"
              aria-label={t('removeLot', { code: lotKey(lot) })}
              onClick={onRemove}
            >
              <X aria-hidden />
            </Button>
          )}
        </div>
      </ShakeOnError>
      <ErrorMessage>{error ?? null}</ErrorMessage>
    </li>
  );
}

/** Form + sticky preview aside (from 1280 px; below that the form stands alone). */
function OpLayout({ children, aside }: { children: ReactNode; aside: ReactNode }) {
  return (
    <div className="grid items-start gap-[24px] xl:grid-cols-[minmax(0,640px)_minmax(280px,360px)]">
      {children}
      <aside className="hidden xl:sticky xl:top-[80px] xl:flex xl:flex-col xl:gap-[16px]">
        {aside}
      </aside>
    </div>
  );
}

/** The preview aside: the output label and the "To submit" checklist. */
function OpPreview({
  lot,
  form,
  grams: g,
  meta,
  items,
  children,
}: {
  lot: LotView | undefined | null;
  form: Form | null;
  grams: bigint | null;
  meta?: ReactNode;
  items: ChecklistItem[];
  children?: ReactNode;
}) {
  const tCreate = useTranslations('lots.create');
  const tPart = useTranslations('lots.part');
  const tForm = useTranslations('lots.form');
  const tCommon = useTranslations('common');
  return (
    <>
      <LabelPreview
        name={lot ? lotName(lot) : '—'}
        detail={
          lot && (
            <>
              <i>{lot.material.botanicalName}</i> · {tPart(lot.material.plantPart)}
              {form ? ` · ${tForm(form)}` : ''}
            </>
          )
        }
        grams={g}
        meta={meta}
      >
        {children}
      </LabelPreview>
      <ChecklistCard
        title={tCreate('preview.requirements')}
        doneLabel={tCommon('requirementMet')}
        items={items}
      />
    </>
  );
}

function useHolderLabel() {
  const t = useTranslations('lots.list');
  const { membership } = useActiveMembership();
  return (l: LotView) => (l.holderOrg.id === membership?.orgId ? t('you') : l.holderOrg.name);
}

// ── Merge ──

function MergeForm({ preset }: { preset: string | null }) {
  const t = useTranslations('ops');
  const { lots, isPending } = useUsableLots();
  const holder = useHolderLabel();
  const [picked, setPicked] = useState<string[] | null>(null);
  // Prefill from the URL once the usable lots have loaded (lots list "Merge selected").
  const ids = picked ?? fromUrl(preset, lots).map((l) => l.id);
  const inputs = ids.map((id) => lots.find((l) => l.id === id)).filter((l) => l !== undefined);
  const first = inputs[0];
  const candidates = first ? lots.filter((l) => sameKind(l, first)) : lots;
  const inG = inputs.reduce((a, l) => a + gramsOf(l), 0n);
  const lines = useMemo<BalanceLine[]>(
    () => (inputs.length ? [{ g: inG, kind: 'output' }] : []),
    [inG, inputs.length],
  );
  const { submit, pending, rowErrors, balanceError } = useSubmit(
    'operation.merge',
    (out) => `/app/lots/${encodeURIComponent(out.outputs[0]?.code ?? '')}`,
  );

  return (
    <OpLayout
      aside={
        <OpPreview
          lot={first}
          form={first?.form ?? null}
          grams={inputs.length ? inG : null}
          meta={
            inputs.length ? (
              <span>{t('preview.fromLots', { n: String(inputs.length) })}</span>
            ) : undefined
          }
          items={[
            { key: 'two', label: t('preview.reqTwoLots'), done: inputs.length >= 2 },
            { key: 'balance', label: t('preview.reqBalanced'), done: inputs.length > 0 },
          ]}
        />
      }
    >
      <Card className="max-w-[640px]" aria-label={t('titles.merge')}>
        <SectionHeader kicker={t('merge.kicker')} title={t('merge.title')} />
        <FadeUp>
          <ul aria-label={t('merge.inputs')}>
            {inputs.map((l) => (
              <LotRow
                key={l.id}
                lot={l}
                holder={holder(l)}
                error={rowErrors[l.id]}
                onRemove={() => {
                  setPicked(ids.filter((x) => x !== l.id));
                }}
              />
            ))}
          </ul>
          <div className="mt-[10px] flex flex-col gap-[6px]">
            <LotPicker
              aria-label={t('merge.addInput')}
              lots={candidates}
              value={null}
              exclude={ids}
              loading={isPending}
              onChange={(l) => {
                setPicked([...ids, l.id]);
              }}
              placeholder={t('merge.addInput')}
              searchPlaceholder={t('shared.search')}
              emptyText={first ? t('merge.sameMaterial') : t('shared.pickerEmpty')}
            />
            <p className="text-text-xs text-fg-muted">{t('merge.sameMaterial')}</p>
          </div>
          {inputs.length > 0 && (
            <p className="mt-[14px] font-mono text-[11px] tracking-[0.06em] text-fg-muted">
              {t('merge.outputNew', { qty: formatKg(inG.toString()) })}
            </p>
          )}
        </FadeUp>
        <BalanceFooter
          inG={inG}
          lines={lines}
          ready={inputs.length >= 2}
          pending={pending}
          serverError={balanceError}
          label={t('merge.submit', { count: inputs.length, n: String(inputs.length) })}
          onSubmit={() => void submit({ lotIds: inputs.map((l) => l.id) })}
        />
      </Card>
    </OpLayout>
  );
}

// ── Split ──

function SplitForm({ preset }: { preset: string | null }) {
  const t = useTranslations('ops');
  const { lots, isPending } = useUsableLots();
  const holder = useHolderLabel();
  const [parentId, setParentId] = useState<string | null>(null);
  const [outs, setOuts] = useState<string[]>(['', '']);
  const parent = lots.find((l) => l.id === (parentId ?? fromUrl(preset, lots)[0]?.id)) ?? null;
  const inG = parent ? gramsOf(parent) : 0n;
  const outG = outs.map(grams);
  const taken = outG.reduce<bigint>((a, g) => a + (g ?? 0n), 0n);
  const remainder = inG - taken;
  const outsKey = outs.join('|');
  const lines = useMemo<BalanceLine[]>(() => {
    const ls: BalanceLine[] = outG.map((g) => ({ g: g ?? 0n, kind: 'output' }));
    // The remainder stays in the parent: it balances the split as long as it isn't negative.
    if (remainder >= 0n) ls.push({ g: remainder, kind: 'output', category: 'REMAINDER' });
    return ls;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [outsKey, inG]);
  const allValid = outG.every((g) => g !== null && g > 0n);
  const { submit, pending, rowErrors, balanceError } = useSubmit('operation.split', () =>
    parent?.code ? `/app/lots/${encodeURIComponent(parent.code)}` : '/app/lots',
  );

  return (
    <OpLayout
      aside={
        <OpPreview
          lot={parent}
          form={parent?.form ?? null}
          grams={parent && taken > 0n ? taken : null}
          meta={parent ? <span>{t('preview.fromLot', { code: lotKey(parent) })}</span> : undefined}
          items={[
            { key: 'parent', label: t('preview.reqParent'), done: parent !== null },
            { key: 'outputs', label: t('preview.reqOutputs'), done: allValid },
            { key: 'fits', label: t('preview.reqFits'), done: parent !== null && remainder >= 0n },
            {
              key: 'balance',
              label: t('preview.reqBalanced'),
              done: parent !== null && allValid && remainder >= 0n,
            },
          ]}
        >
          {parent && (
            <div>
              <dt className="sr-only">{t('preview.outputs')}</dt>
              {outG.map((g, i) => (
                <dd
                  key={i}
                  className="flex justify-between gap-[12px] font-mono text-[12px] text-fg-muted tnum"
                >
                  <span>{t('preview.outputN', { n: String(i + 1) })}</span>
                  <span className="text-fg">{g !== null ? `${kgText(g)} kg` : '—'}</span>
                </dd>
              ))}
              <dd className="flex justify-between gap-[12px] font-mono text-[12px] text-fg-muted tnum">
                <span>{t('preview.remainder', { code: lotKey(parent) })}</span>
                <span>{kgText(remainder < 0n ? 0n : remainder)} kg</span>
              </dd>
            </div>
          )}
        </OpPreview>
      }
    >
      <Card className="max-w-[640px]" aria-label={t('titles.split')}>
        <SectionHeader
          kicker={t('split.kicker')}
          title={
            parent
              ? t('split.title', { code: lotKey(parent), qty: formatKg(parent.qtyG) })
              : t('titles.split')
          }
        />
        <FadeUp className="flex flex-col gap-[14px]">
          <FormField
            label={t('split.parent')}
            required
            error={parent ? rowErrors[parent.id] : null}
          >
            {(a11y) => (
              <LotPicker
                {...a11y}
                lots={lots}
                value={parent?.id ?? null}
                loading={isPending}
                onChange={(l) => {
                  setParentId(l.id);
                }}
                placeholder={t('shared.picker')}
                searchPlaceholder={t('shared.search')}
                emptyText={t('shared.pickerEmpty')}
              />
            )}
          </FormField>
          {parent && (
            <p className="text-text-xs text-fg-muted">
              {lotName(parent)} · <i>{parent.material.botanicalName}</i> · {holder(parent)}
            </p>
          )}
          <ul aria-label={t('split.outputs')} className="flex flex-col gap-[10px]">
            {outs.map((kg, i) => (
              <li key={i} className="flex items-start gap-[12px]">
                <FormField
                  className="flex-1"
                  label={t('split.outputLabel', { n: String(i + 1) })}
                  required
                >
                  {(a11y) => (
                    <QtyInput
                      id={a11y.id}
                      aria-describedby={a11y['aria-describedby']}
                      value={kg}
                      unitSwitch={false}
                      onChange={(v) => {
                        setOuts(outs.map((o, j) => (j === i ? v : o)));
                      }}
                    />
                  )}
                </FormField>
                {outs.length > 1 && (
                  <Button
                    size="icon"
                    variant="ghost"
                    className="mt-[26px]"
                    aria-label={t('split.removeOutput', { n: String(i + 1) })}
                    onClick={() => {
                      setOuts(outs.filter((_, j) => j !== i));
                    }}
                  >
                    <Minus aria-hidden />
                  </Button>
                )}
              </li>
            ))}
          </ul>
          <div className="flex items-center justify-between gap-[12px]">
            <Button
              variant="ghost"
              size="sm"
              icon={<Plus aria-hidden />}
              disabled={outs.length >= MAX_SPLIT}
              title={outs.length >= MAX_SPLIT ? t('split.maxOutputs') : undefined}
              onClick={() => {
                setOuts([...outs, '']);
              }}
            >
              {t('split.addOutput')}
            </Button>
          </div>
          {parent && (
            <div
              className={cn(
                'flex items-baseline justify-between gap-[12px] rounded-sm border px-[12px] py-[8px] text-text-sm',
                remainder === 0n
                  ? 'border-ok-border bg-ok-bg text-ok-fg'
                  : 'border-divider text-fg-muted',
              )}
            >
              <span>{t('split.remainder', { code: lotKey(parent) })}</span>
              <span className="font-mono text-[12px] tnum">
                {kgText(remainder < 0n ? 0n : remainder)} kg
              </span>
            </div>
          )}
        </FadeUp>
        <BalanceFooter
          inG={inG}
          lines={parent ? lines : []}
          ready={parent !== null && allValid}
          pending={pending}
          serverError={balanceError}
          label={t('split.submit', { count: outs.length, n: String(outs.length) })}
          onSubmit={() => {
            if (!parent) return;
            void submit({ lotId: parent.id, outputsKg: outs.map((o) => o.trim()) });
          }}
        />
      </Card>
    </OpLayout>
  );
}

// ── Process ──

interface LossRow {
  category: LossCategory;
  kg: string;
  note: string;
}

function ProcessForm({ preset }: { preset: string | null }) {
  const t = useTranslations('ops');
  const tProc = useTranslations('ops.process');
  const tForm = useTranslations('lots.form');
  const { lots, isPending } = useUsableLots();
  const holder = useHolderLabel();
  // Inputs: lot id → kg taken (defaults to the whole lot).
  const [inputs, setInputs] = useState<{ id: string; kg: string }[] | null>(null);
  const rows = inputs ?? fromUrl(preset, lots).map((l) => ({ id: l.id, kg: kgText(gramsOf(l)) }));
  const [steps, setSteps] = useState<ProcessStep[]>([]);
  const [outputForm, setOutputForm] = useState<Form | null>(null);
  const [outKg, setOutKg] = useState('');
  const [losses, setLosses] = useState<LossRow[]>([]);

  const resolved = rows
    .map((r) => ({ ...r, lot: lots.find((l) => l.id === r.id) }))
    .filter((r): r is { id: string; kg: string; lot: LotView } => r.lot !== undefined);
  const inG = resolved.reduce<bigint>((a, r) => a + (grams(r.kg) ?? 0n), 0n);
  const outG = grams(outKg);
  const lossG = losses.map((l) => grams(l.kg));
  const lines = useMemo<BalanceLine[]>(
    () => [
      ...(outG !== null ? [{ g: outG, kind: 'output' as const }] : []),
      ...losses.map((l, i) => ({ g: lossG[i] ?? 0n, kind: 'loss' as const, category: l.category })),
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [outKg, losses],
  );
  const yieldPct =
    inG > 0n && outG !== null ? (Number((outG * 10000n) / inG) / 100).toFixed(2) : null;
  const inputsValid = resolved.every((r) => {
    const g = grams(r.kg);
    return g !== null && g > 0n && g <= gramsOf(r.lot);
  });
  const ready =
    resolved.length > 0 &&
    inputsValid &&
    steps.length > 0 &&
    outputForm !== null &&
    outG !== null &&
    outG > 0n &&
    lossG.every((g) => g !== null && g > 0n);
  const { submit, pending, rowErrors, balanceError } = useSubmit(
    'operation.process',
    (out) => `/app/lots/${encodeURIComponent(out.outputs[0]?.code ?? '')}`,
  );
  const head = resolved[0]?.lot;
  const balanced =
    resolved.length > 0 &&
    outG !== null &&
    lossG.every((g) => g !== null) &&
    checkBalance({
      inputs: resolved.map((r) => grams(r.kg) ?? 0n),
      outputs: [outG],
      losses: lossG,
    }).ok;

  return (
    <OpLayout
      aside={
        <OpPreview
          lot={head}
          form={outputForm}
          grams={outG}
          meta={
            head ? (
              <span>
                {resolved.length === 1
                  ? t('preview.fromLot', { code: lotKey(head) })
                  : t('preview.fromLots', { n: String(resolved.length) })}
              </span>
            ) : undefined
          }
          items={[
            {
              key: 'inputs',
              label: t('preview.reqInputs'),
              done: resolved.length > 0 && inputsValid,
            },
            { key: 'steps', label: t('preview.reqSteps'), done: steps.length > 0 },
            { key: 'form', label: t('preview.reqForm'), done: outputForm !== null },
            { key: 'qty', label: t('preview.reqOutputQty'), done: outG !== null && outG > 0n },
            { key: 'balance', label: t('preview.reqBalanced'), done: balanced },
          ]}
        />
      }
    >
      <Card className="max-w-[640px]" aria-label={t('titles.process')}>
        <SectionHeader
          kicker={tProc('kicker')}
          title={
            head && resolved.length === 1
              ? tProc('title', { code: lotKey(head), qty: formatKg(head.qtyG) })
              : t('titles.process')
          }
        />
        <FadeUp className="flex flex-col gap-[16px]">
          <div>
            <ul aria-label={tProc('inputs')}>
              {resolved.map((r) => (
                <LotRow
                  key={r.id}
                  lot={r.lot}
                  holder={holder(r.lot)}
                  error={rowErrors[r.id]}
                  onRemove={() => {
                    setInputs(rows.filter((x) => x.id !== r.id));
                  }}
                >
                  <QtyInput
                    aria-label={tProc('takeFrom', { code: lotKey(r.lot) })}
                    className="ml-auto w-[120px] shrink-0 sm:w-[150px]"
                    value={r.kg}
                    unitSwitch={false}
                    hideHelper
                    onChange={(v) => {
                      setInputs(rows.map((x) => (x.id === r.id ? { ...x, kg: v } : x)));
                    }}
                  />
                </LotRow>
              ))}
            </ul>
            <LotPicker
              className="mt-[8px]"
              aria-label={tProc('addInput')}
              lots={lots}
              value={null}
              exclude={rows.map((r) => r.id)}
              loading={isPending}
              onChange={(l) => {
                setInputs([...rows, { id: l.id, kg: kgText(gramsOf(l)) }]);
              }}
              placeholder={tProc('addInput')}
              searchPlaceholder={t('shared.search')}
              emptyText={t('shared.pickerEmpty')}
            />
          </div>

          <fieldset>
            <legend className="mb-[8px] text-text-sm font-medium text-fg">{tProc('steps')}</legend>
            <div className="flex flex-wrap gap-[6px]">
              {STEPS.map((s) => {
                const on = steps.includes(s);
                return (
                  <button
                    key={s}
                    type="button"
                    aria-pressed={on}
                    onClick={() => {
                      setSteps(on ? steps.filter((x) => x !== s) : [...steps, s]);
                    }}
                    className={cn(
                      'inline-flex h-[32px] items-center gap-[4px] rounded-pill border px-[12px] text-text-xs font-medium transition-[color,background-color,border-color,transform] duration-[var(--dur-1)] active:scale-[0.98] reduced:active:scale-100 pointer-coarse:h-[44px]',
                      on
                        ? 'border-ok-border bg-ok-bg text-ok-fg'
                        : 'border-border text-fg-muted hover:text-fg',
                    )}
                  >
                    {tProc(`step.${s}`)}
                    {on && <span aria-hidden>✓</span>}
                  </button>
                );
              })}
            </div>
          </fieldset>

          <div className="grid gap-[16px] sm:grid-cols-2">
            <FormField label={tProc('outputForm')} required>
              {(a11y) => (
                <Select
                  value={outputForm ?? undefined}
                  onValueChange={(v) => {
                    setOutputForm(v as Form);
                  }}
                >
                  <SelectTrigger {...a11y} className="w-full">
                    <SelectValue placeholder={tProc('outputFormPlaceholder')} />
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
            <FormField label={tProc('outputQty')} required>
              {(a11y) => (
                <QtyInput
                  id={a11y.id}
                  aria-describedby={a11y['aria-describedby']}
                  value={outKg}
                  unitSwitch={false}
                  onChange={(v) => {
                    setOutKg(v);
                  }}
                />
              )}
            </FormField>
          </div>
          {yieldPct !== null && (
            <Readout size="sm" label={tProc('yield')} value={yieldPct} unit="%" animate="roll" />
          )}

          <fieldset>
            <legend className="mb-[8px] text-text-sm font-medium text-fg">{tProc('losses')}</legend>
            <ul className="flex flex-col gap-[10px]">
              {losses.map((l, i) => (
                <li key={i} className="grid grid-cols-[1fr_150px_auto] items-start gap-[8px]">
                  <Select
                    value={l.category}
                    onValueChange={(v) => {
                      setLosses(
                        losses.map((x, j) => (j === i ? { ...x, category: v as LossCategory } : x)),
                      );
                    }}
                  >
                    <SelectTrigger
                      className="w-full"
                      aria-label={tProc('lossCategoryLabel', { n: String(i + 1) })}
                    >
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {PROCESS_LOSSES.map((c) => (
                        <SelectItem key={c} value={c}>
                          {tProc(`lossCategory.${c}`)}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <QtyInput
                    aria-label={tProc('lossQtyLabel', { n: String(i + 1) })}
                    value={l.kg}
                    unitSwitch={false}
                    hideHelper
                    onChange={(v) => {
                      setLosses(losses.map((x, j) => (j === i ? { ...x, kg: v } : x)));
                    }}
                  />
                  <Button
                    size="icon"
                    variant="ghost"
                    aria-label={tProc('removeLoss', { n: String(i + 1) })}
                    onClick={() => {
                      setLosses(losses.filter((_, j) => j !== i));
                    }}
                  >
                    <Minus aria-hidden />
                  </Button>
                  {(l.category === 'OTHER' || l.note) && (
                    <Input
                      className="col-span-3"
                      aria-label={tProc('lossNote')}
                      placeholder={tProc('lossNote')}
                      maxLength={500}
                      value={l.note}
                      onChange={(e) => {
                        setLosses(
                          losses.map((x, j) => (j === i ? { ...x, note: e.target.value } : x)),
                        );
                      }}
                    />
                  )}
                </li>
              ))}
            </ul>
            <Button
              variant="ghost"
              size="sm"
              className="mt-[8px]"
              icon={<Plus aria-hidden />}
              disabled={losses.length >= MAX_LOSSES}
              onClick={() => {
                const used = new Set(losses.map((x) => x.category));
                const next = PROCESS_LOSSES.find((c) => !used.has(c)) ?? 'OTHER';
                setLosses([...losses, { category: next, kg: '', note: '' }]);
              }}
            >
              {tProc('addLoss')}
            </Button>
          </fieldset>
        </FadeUp>
        <BalanceFooter
          inG={inG}
          lines={resolved.length ? lines : []}
          ready={ready}
          pending={pending}
          serverError={balanceError}
          label={tProc('submit')}
          onSubmit={() => {
            if (!outputForm) return;
            void submit({
              inputs: resolved.map((r) => ({ lotId: r.id, qtyKg: r.kg.trim() })),
              steps,
              outputForm,
              outputKg: outKg.trim(),
              losses: losses.map((l) => ({
                category: l.category,
                qtyKg: l.kg.trim(),
                ...(l.note.trim() && { note: l.note.trim() }),
              })),
            });
          }}
        />
      </Card>
    </OpLayout>
  );
}
