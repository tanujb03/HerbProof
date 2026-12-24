'use client';

// /app/onboarding (screen 05): a centred column (max-w 640) with no sidebar. Four steps, each saved
// by its own command (org.update or org.create, site.create, member.invite ×n, catalog.seedDefaults),
// so a refresh resumes at the first incomplete step (resume.ts). ORG_ADMIN only; others go to /app.
import { useQueryClient } from '@tanstack/react-query';
import { Check, Copy, Plus, X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useEffect, useState, type ReactNode } from 'react';
import { v7 as uuidv7 } from 'uuid';

import { FormField } from '@/components/domain/FormField';
import { Stepper } from '@/components/domain/Stepper';
import { FadeUp } from '@/components/motion/FadeUp';
import { useResinWipe } from '@/components/motion/ResinWipe';
import { useActiveMembership } from '@/components/shell/useActiveMembership';
import { EmptyState } from '@/components/states/EmptyState';
import { CardSkeleton } from '@/components/states/Skeletons';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { ApiError, apiCommand } from '@/lib/api/client';
import { useApiQuery, useIdempotencyKey } from '@/lib/api/hooks';
import { setOrgId } from '@/lib/api/orgStore';
import { commandBus } from '@/lib/commandBus';
import { Link, useRouter } from '@/lib/i18n/navigation';
import { notify } from '@/lib/toast';
import {
  DEFAULT_MATERIAL_KEYS,
  DEMO_SPEC_TEMPLATE_NAME,
  GSTIN_RE,
  OrgKind,
  rolesForKinds,
  SiteType,
  STATES_AND_UTS,
  type DefaultMaterialKey,
  type Role,
} from '@herbproof/shared';

import { firstIncompleteStep, readMarks, writeMark } from './resume';

const STEP_KEYS = ['org', 'site', 'team', 'catalog'] as const;
const MAX_INVITES = 10;

/** One translated error string for a failed command. */
function useCommandError() {
  const tErr = useTranslations('errors');
  const tAuth = useTranslations('auth.errors');
  return (e: unknown) =>
    e instanceof ApiError && tErr.has(e.code as 'E_VALIDATION')
      ? tErr(e.code as 'E_VALIDATION')
      : tAuth('generic');
}

export function OnboardingPage() {
  const t = useTranslations('onboarding');
  const router = useRouter();
  const { me, membership, ready } = useActiveMembership();
  const orgId = membership?.orgId ?? null;
  const enabled = ready && orgId !== null;
  const sites = useApiQuery('site.list', {}, { enabled });
  const members = useApiQuery('org.members', {}, { enabled });
  const specs = useApiQuery('spec.list', {}, { enabled });
  // Bumped after a local mark (skip/sent) so the derived step re-reads localStorage.
  const [, setMarksVersion] = useState(0);
  const [finished, setFinished] = useState(false);

  const isAdmin = membership === null || membership.roles.includes('ORG_ADMIN');
  useEffect(() => {
    if (me.data && !isAdmin) router.replace('/app');
  }, [me.data, isAdmin, router]);

  const loading =
    !me.data ||
    (orgId !== null && (!ready || sites.isPending || members.isPending || specs.isPending));

  // Re-derived on every render; bumping the counter forces one after a local mark.
  const step = loading
    ? 0
    : firstIncompleteStep({
        hasOrg: membership !== null,
        orgState: membership?.state ?? null,
        siteCount: sites.data?.items.length ?? 0,
        memberCount: members.data?.items.length ?? 0,
        hasTemplateSpec: (specs.data?.items ?? []).some((s) => s.name === DEMO_SPEC_TEMPLATE_NAME),
        marks: readMarks(orgId),
      });

  const mark = (m: 'team' | 'catalog') => {
    if (orgId) writeMark(orgId, m);
    setMarksVersion((v) => v + 1);
  };

  const current = finished ? 4 : step;

  return (
    <div className="min-h-dvh bg-bg-canvas">
      <header className="flex h-[56px] items-center justify-between border-b border-divider px-[16px] md:px-[24px]">
        <span className="inline-flex items-center gap-[2px] font-display text-[15px] font-extrabold tracking-[0.02em] text-fg">
          HERBPROOF
          <span aria-hidden className="size-[7px] translate-y-[-5px] rounded-full bg-lime" />
        </span>
        <Button asChild variant="ghost" size="sm">
          <Link href="/app">{t('skip')}</Link>
        </Button>
      </header>
      <main id="main" className="mx-auto w-full max-w-[640px] px-[16px] pb-[96px] pt-[32px]">
        <Stepper
          steps={STEP_KEYS.map((k) => t(`steps.${k}`))}
          current={current}
          label={t('stepper')}
          className="mb-[24px]"
        />
        {loading ? (
          <CardSkeleton lines={5} />
        ) : current === 4 ? (
          <DoneCard />
        ) : (
          <FadeUp key={current}>
            <Card className="p-[24px]">
              <p className="mb-[4px] font-mono text-[11px] tracking-[0.08em] text-fg-muted">
                {t('stepOf', { n: String(current + 1) })}
              </p>
              <h1 className="mb-[20px] text-text-xl font-semibold text-fg">
                {t(`steps.${STEP_KEYS[current]}`)}
              </h1>
              {current === 0 && <OrgStep membership={membership} />}
              {current === 1 && <SiteStep defaultState={membership?.state ?? null} />}
              {current === 2 && membership && (
                <TeamStep
                  roles={rolesForKinds(membership.kinds)}
                  onDone={() => {
                    mark('team');
                  }}
                />
              )}
              {current === 3 && (
                <CatalogStep
                  onDone={() => {
                    mark('catalog');
                    setFinished(true);
                  }}
                />
              )}
            </Card>
          </FadeUp>
        )}
      </main>
    </div>
  );
}

type Membership = NonNullable<ReturnType<typeof useActiveMembership>['membership']>;

function StepActions({ children }: { children: ReactNode }) {
  return <div className="mt-[24px] flex items-center justify-end gap-[8px]">{children}</div>;
}

function ErrorLine({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <p role="alert" className="mt-[16px] text-text-sm text-bad-fg">
      {message}
    </p>
  );
}

// ── Step 1: organisation ──
function OrgStep({ membership }: { membership: Membership | null }) {
  const t = useTranslations('onboarding');
  const tKind = useTranslations('shell.orgKind');
  const tAuthErr = useTranslations('auth.errors');
  const commandError = useCommandError();
  const qc = useQueryClient();
  const [key] = useIdempotencyKey();
  const [gstinKey] = useIdempotencyKey();
  const [name, setName] = useState(membership?.orgName ?? '');
  const [kind, setKind] = useState<OrgKind | ''>(membership?.kinds[0] ?? '');
  const [state, setState] = useState(membership?.state ?? '');
  const [gstin, setGstin] = useState(membership?.gstin ?? '');
  const [touched, setTouched] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const gstinValue = gstin.trim().toUpperCase();
  const gstinError = gstinValue !== '' && !GSTIN_RE.test(gstinValue) ? tAuthErr('gstin') : null;
  const missing = (v: string) => (touched && v.trim() === '' ? tAuthErr('required') : null);

  async function submit() {
    setTouched(true);
    if (!name.trim() || !kind || !state || gstinError) return;
    setBusy(true);
    setError(null);
    try {
      if (membership) {
        const { receipt } = await apiCommand(
          'org.update',
          {
            name: name.trim(),
            // Keep the org's other kinds: the select edits the first one only.
            kinds: [kind, ...membership.kinds.filter((k) => k !== kind)],
            state,
            gstin: gstinValue,
          },
          { idempotencyKey: key },
        );
        commandBus.emit({ name: 'org.update', receipt });
      } else {
        const { data, receipt } = await apiCommand(
          'org.create',
          { name: name.trim(), kinds: [kind], state },
          { idempotencyKey: key },
        );
        commandBus.emit({ name: 'org.create', receipt });
        setOrgId(data.org.id);
        if (gstinValue) {
          await apiCommand('org.update', { gstin: gstinValue }, { idempotencyKey: gstinKey });
        }
      }
      await qc.invalidateQueries({ queryKey: ['me'] });
    } catch (e) {
      setError(commandError(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        void submit();
      }}
      className="flex flex-col gap-[16px]"
    >
      <FormField label={t('org.name')} required error={missing(name)}>
        {(a11y) => (
          <Input
            {...a11y}
            value={name}
            onChange={(e) => {
              setName(e.target.value);
            }}
            autoComplete="organization"
          />
        )}
      </FormField>
      <div className="grid gap-[16px] sm:grid-cols-2">
        <FormField label={t('org.type')} required error={missing(kind)}>
          {(a11y) => (
            <Select
              value={kind}
              onValueChange={(v) => {
                setKind(v as OrgKind);
              }}
            >
              <SelectTrigger {...a11y} className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {Object.values(OrgKind).map((k) => (
                  <SelectItem key={k} value={k}>
                    {tKind(k)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
        </FormField>
        <StateSelect
          label={t('org.state')}
          value={state}
          onChange={setState}
          error={missing(state)}
        />
      </div>
      <FormField
        label={t('org.gstin')}
        hint={t('org.gstinHint')}
        error={gstinError}
        valid={gstinValue !== '' && !gstinError}
      >
        {(a11y) => (
          <Input
            {...a11y}
            value={gstin}
            maxLength={15}
            onChange={(e) => {
              setGstin(e.target.value.toUpperCase());
            }}
            className="font-mono uppercase"
            placeholder="27AAPFU0939F1ZV"
          />
        )}
      </FormField>
      <ErrorLine message={error} />
      <StepActions>
        <Button type="submit" loading={busy}>
          {t('continue')}
        </Button>
      </StepActions>
    </form>
  );
}

function StateSelect({
  label,
  value,
  onChange,
  error,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  error: string | null;
}) {
  const t = useTranslations('onboarding.org');
  return (
    <FormField label={label} required error={error}>
      {(a11y) => (
        <Select value={value} onValueChange={onChange}>
          <SelectTrigger {...a11y} className="w-full">
            <SelectValue placeholder={t('statePlaceholder')} />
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
  );
}

// ── Step 2: first site ──
function SiteStep({ defaultState }: { defaultState: string | null }) {
  const t = useTranslations('onboarding');
  const tSite = useTranslations('siteType');
  const tAuthErr = useTranslations('auth.errors');
  const commandError = useCommandError();
  const qc = useQueryClient();
  const [key] = useIdempotencyKey();
  const [name, setName] = useState('');
  const [type, setType] = useState<SiteType | ''>('');
  const [district, setDistrict] = useState('');
  const [state, setState] = useState(defaultState ?? '');
  const [touched, setTouched] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const missing = (v: string) => (touched && v.trim() === '' ? tAuthErr('required') : null);

  async function submit() {
    setTouched(true);
    const st = STATES_AND_UTS.find((s) => s === state);
    if (!name.trim() || !type || !district.trim() || !st) return;
    setBusy(true);
    setError(null);
    try {
      const { receipt } = await apiCommand(
        'site.create',
        { name: name.trim(), type, district: district.trim(), state: st },
        { idempotencyKey: key },
      );
      commandBus.emit({ name: 'site.create', receipt });
      await qc.invalidateQueries({ queryKey: ['site.list'] });
    } catch (e) {
      setError(commandError(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        void submit();
      }}
      className="flex flex-col gap-[16px]"
    >
      <FormField label={t('site.name')} required error={missing(name)}>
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
      <FormField label={t('site.type')} required error={missing(type)}>
        {(a11y) => (
          <Select
            value={type}
            onValueChange={(v) => {
              setType(v as SiteType);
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
      <div className="grid gap-[16px] sm:grid-cols-2">
        <FormField label={t('site.district')} required error={missing(district)}>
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
        <StateSelect
          label={t('site.state')}
          value={state}
          onChange={setState}
          error={missing(state)}
        />
      </div>
      <p className="text-text-sm text-fg-muted">{t('site.note')}</p>
      <ErrorLine message={error} />
      <StepActions>
        <Button type="submit" loading={busy}>
          {t('continue')}
        </Button>
      </StepActions>
    </form>
  );
}

// ── Step 3: invite the team ──
interface Row {
  id: number;
  /** Idempotency-Key for this row's invite, reused if the row is sent again. */
  key: string;
  email: string;
  role: Role | '';
  /** The server's answer when this row's invite failed. */
  failed?: string;
}

const newRow = (id: number): Row => ({ id, key: uuidv7(), email: '', role: '' });

function TeamStep({ roles, onDone }: { roles: Role[]; onDone: () => void }) {
  const t = useTranslations('onboarding');
  const tRole = useTranslations('shell.role');
  const tAuthErr = useTranslations('auth.errors');
  const commandError = useCommandError();
  const qc = useQueryClient();
  const [rows, setRows] = useState<Row[]>([newRow(1)]);
  const [touched, setTouched] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [links, setLinks] = useState<{ email: string; url: string }[] | null>(null);

  const emailOk = (v: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim());
  const rowError = (r: Row, field: 'email' | 'role') => {
    if (!touched) return null;
    if (field === 'email') return emailOk(r.email) ? (r.failed ?? null) : tAuthErr('email');
    return r.role ? null : tAuthErr('required');
  };
  const update = (id: number, patch: Partial<Row>) => {
    // Editing a failed row clears its error (and the next send reuses the row's key only if unchanged).
    setRows((rs) =>
      rs.map((r) => (r.id === id ? { ...r, ...patch, failed: undefined, key: uuidv7() } : r)),
    );
  };

  async function send() {
    setTouched(true);
    if (rows.some((r) => !emailOk(r.email) || !r.role)) return;
    setBusy(true);
    setError(null);
    // Every row is tried; sent rows leave the form, failed rows stay with their error to fix or retry.
    const sent: { email: string; url: string }[] = [];
    const left: Row[] = [];
    for (const r of rows) {
      try {
        const { data, receipt } = await apiCommand(
          'member.invite',
          { email: r.email.trim(), roles: [r.role as Role] },
          { idempotencyKey: r.key },
        );
        commandBus.emit({ name: 'member.invite', receipt });
        sent.push({ email: r.email.trim(), url: `${window.location.origin}${data.url}` });
      } catch (e) {
        left.push({ ...r, failed: commandError(e) });
      }
    }
    if (sent.length) await qc.invalidateQueries({ queryKey: ['mywork.queue'] });
    setLinks((l) => [...(l ?? []), ...sent]);
    setRows(left);
    setBusy(false);
  }

  if (links && rows.length === 0)
    return (
      <div className="flex flex-col gap-[12px]">
        <p className="text-text-sm text-fg">
          {t('team.sent', { count: links.length, n: String(links.length) })}
        </p>
        <p className="text-text-sm text-fg-muted">{t('team.linksNote')}</p>
        <ul className="flex flex-col divide-y divide-divider rounded-md border border-border">
          {links.map((l) => (
            <li key={l.url} className="flex items-center gap-[8px] px-[12px] py-[8px]">
              <span className="min-w-0 flex-1 truncate text-text-sm text-fg">{l.email}</span>
              <Button
                variant="secondary"
                size="sm"
                icon={<Copy aria-hidden />}
                onClick={() => {
                  void navigator.clipboard
                    .writeText(l.url)
                    .then(() => notify.success(t('team.copied')));
                }}
              >
                {t('team.copy')}
              </Button>
            </li>
          ))}
        </ul>
        <ErrorLine message={error} />
        <StepActions>
          <Button onClick={onDone}>{t('continue')}</Button>
        </StepActions>
      </div>
    );

  return (
    <form
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        void send();
      }}
      className="flex flex-col gap-[12px]"
    >
      {links && links.length > 0 && (
        <p className="text-text-sm text-fg">
          {t('team.sent', { count: links.length, n: String(links.length) })}
        </p>
      )}
      {rows.map((r, i) => (
        <div
          key={r.id}
          className="grid grid-cols-[1fr_auto] items-start gap-[8px] sm:grid-cols-[1fr_200px_auto]"
        >
          <FormField
            label={t('team.email')}
            error={rowError(r, 'email')}
            className="col-span-2 sm:col-span-1"
          >
            {(a11y) => (
              <Input
                {...a11y}
                type="email"
                value={r.email}
                onChange={(e) => {
                  update(r.id, { email: e.target.value });
                }}
              />
            )}
          </FormField>
          <FormField label={t('team.role')} error={rowError(r, 'role')}>
            {(a11y) => (
              <Select
                value={r.role}
                onValueChange={(v) => {
                  update(r.id, { role: v as Role });
                }}
              >
                <SelectTrigger {...a11y} className="w-full">
                  <SelectValue placeholder={t('team.rolePlaceholder')} />
                </SelectTrigger>
                <SelectContent>
                  {roles.map((role) => (
                    <SelectItem key={role} value={role}>
                      {tRole(role)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          </FormField>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="mt-[22px]"
            aria-label={t('team.remove', { n: String(i + 1) })}
            disabled={rows.length === 1}
            onClick={() => {
              setRows((rs) => rs.filter((x) => x.id !== r.id));
            }}
          >
            <X aria-hidden />
          </Button>
        </div>
      ))}
      <div className="flex items-center gap-[12px]">
        <Button
          type="button"
          variant="secondary"
          size="sm"
          icon={<Plus aria-hidden />}
          disabled={rows.length >= MAX_INVITES}
          onClick={() => {
            setRows((rs) => [...rs, newRow(Math.max(...rs.map((x) => x.id)) + 1)]);
          }}
        >
          {t('team.add')}
        </Button>
        {rows.length >= MAX_INVITES && (
          <span className="text-text-xs text-fg-muted">{t('team.max')}</span>
        )}
      </div>
      <ErrorLine message={error} />
      <StepActions>
        <Button type="button" variant="link" onClick={onDone}>
          {t('team.skip')}
        </Button>
        <Button type="submit" loading={busy}>
          {t('team.send')}
        </Button>
      </StepActions>
    </form>
  );
}

// ── Step 4: starter catalog ──
function CatalogStep({ onDone }: { onDone: () => void }) {
  const t = useTranslations('onboarding');
  const commandError = useCommandError();
  const qc = useQueryClient();
  const [key] = useIdempotencyKey();
  const [materials, setMaterials] = useState<DefaultMaterialKey[]>([...DEFAULT_MATERIAL_KEYS]);
  const [template, setTemplate] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function finish() {
    setBusy(true);
    setError(null);
    try {
      if (materials.length > 0 || template) {
        const { receipt } = await apiCommand(
          'catalog.seedDefaults',
          { materials, specTemplate: template },
          { idempotencyKey: key },
        );
        commandBus.emit({ name: 'catalog.seedDefaults', receipt });
        await Promise.all(
          ['material.search', 'spec.list'].map((q) => qc.invalidateQueries({ queryKey: [q] })),
        );
      }
      onDone();
    } catch (e) {
      setError(commandError(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col gap-[20px]">
      <fieldset>
        <legend className="mb-[8px] text-text-xs font-medium text-fg">
          {t('catalog.materials')}
        </legend>
        <ul className="flex flex-col gap-[8px]">
          {DEFAULT_MATERIAL_KEYS.map((m) => (
            <li key={m} className="flex items-center gap-[10px]">
              <Checkbox
                id={`mat-${m}`}
                checked={materials.includes(m)}
                onCheckedChange={(c) => {
                  setMaterials((ms) => (c === true ? [...ms, m] : ms.filter((x) => x !== m)));
                }}
              />
              <Label htmlFor={`mat-${m}`} className="mb-0 text-text-sm font-normal">
                {t(`materials.${m}`)}
              </Label>
            </li>
          ))}
        </ul>
      </fieldset>
      <fieldset>
        <legend className="mb-[8px] text-text-xs font-medium text-fg">
          {t('catalog.template')}
        </legend>
        <div className="flex items-start gap-[10px]">
          <Checkbox
            id="spec-template"
            checked={template}
            onCheckedChange={(c) => {
              setTemplate(c === true);
            }}
            className="mt-[2px]"
          />
          <div>
            <Label htmlFor="spec-template" className="mb-0 text-text-sm font-normal">
              {DEMO_SPEC_TEMPLATE_NAME}
            </Label>
            <p className="mt-[2px] text-text-xs text-fg-muted">{t('catalog.templateNote')}</p>
          </div>
        </div>
      </fieldset>
      <ErrorLine message={error} />
      <StepActions>
        <Button onClick={() => void finish()} loading={busy} icon={<Check aria-hidden />}>
          {t('catalog.finish')} <span aria-hidden>→</span>
        </Button>
      </StepActions>
    </div>
  );
}

// ── Success ──
function DoneCard() {
  const t = useTranslations('onboarding.done');
  const router = useRouter();
  const wipe = useResinWipe();
  return (
    <FadeUp>
      <Card className="p-[24px]">
        <EmptyState
          sketch="ashwagandha-plant"
          title={t('title')}
          action={
            <div className="flex flex-wrap justify-center gap-[8px]">
              <Button asChild>
                <Link href="/app/lots/new">{t('firstLot')}</Link>
              </Button>
              <Button
                variant="secondary"
                onClick={() =>
                  void wipe(() => {
                    router.push('/app');
                  })
                }
              >
                {t('myWork')}
              </Button>
            </div>
          }
        />
      </Card>
    </FadeUp>
  );
}
