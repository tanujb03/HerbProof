'use client';

// Settings (screen 28, `/app/settings/{org,members,partners,profile}`): tabs Organisation /
// Members / Partners (ORG_ADMIN) / Profile (everyone).
// - Organisation: name, type, district, state, GSTIN; the org ID partners use; MI-14 save readout.
//   `?new=1` (org switcher) opens "Create an organisation".
// - Members: table with roles and status; Invite member (the link is shown once); Edit roles;
//   Suspend asks you to type the member's name — the confirm button fills left → right as the
//   characters match (the screen's danger pattern; there is no destructive org-level command).
// - Partners: requests to you (Accept / Decline), your requests, partners (Revoke); request by org ID.
// - Profile: Appearance (Light / Dark / System → `hp.theme` and the profile), Language, Copilot voice
//   replies, Restart the Follow-the-lot tour, and the voice privacy note (verbatim).
import { Copy } from 'lucide-react';
import { useSearchParams } from 'next/navigation';
import { useLocale, useTranslations } from 'next-intl';
import { useState, type ReactNode } from 'react';

import { DataTable } from '@/components/domain/DataTable';
import { FormField } from '@/components/domain/FormField';
import { SaveReadout, type SaveState } from '@/components/motion/SaveReadout';
import { ErrorMessage } from '@/components/motion/ShakeOnError';
import { useBreadcrumbs } from '@/components/shell/breadcrumbs';
import { PageHeader } from '@/components/shell/PageHeader';
import { useTour } from '@/components/shell/tour';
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
import { Switch } from '@/components/ui/switch';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useProfileUpdate } from '@/features/profile/hooks';
import { useErrorText } from '@/lib/api/useErrorText';
import { formatDate, formatStamp } from '@/lib/format/date';
import { usePathname, useRouter } from '@/lib/i18n/navigation';
import { ThemeToggle } from '@/lib/theme/ThemeToggle';
import { notify } from '@/lib/toast';
import { useMinWidth } from '@/lib/useMinWidth';
import { cn } from '@/lib/utils';
import { OrgKind, type Role } from '@herbproof/shared';

import { typedShare } from './confirm';
import { useMe, useMembers, useOrgCommand, usePartners } from './hooks';

import type { ColumnDef } from '@tanstack/react-table';

export type SettingsTab = 'org' | 'members' | 'partners' | 'profile';
const ADMIN_TABS: SettingsTab[] = ['org', 'members', 'partners'];
const ROLES: Role[] = [
  'ORG_ADMIN',
  'COLLECTOR',
  'PROCESSOR',
  'LAB_TECH',
  'LAB_SIGNATORY',
  'QA_MANAGER',
];
const KINDS = Object.values(OrgKind) as OrgKind[];

export function SettingsPage({ tab }: { tab: SettingsTab }) {
  const t = useTranslations('settings');
  const tShell = useTranslations('shell');
  const router = useRouter();
  const { membership } = useActiveMembership();
  const isAdmin = (membership?.roles ?? []).includes('ORG_ADMIN');
  const tabs: SettingsTab[] = isAdmin ? [...ADMIN_TABS, 'profile'] : ['profile'];
  const current = tabs.includes(tab) ? tab : 'profile';
  useBreadcrumbs([
    { label: t('title'), href: '/app/settings/profile' },
    { label: t(`tabs.${current}`) },
  ]);

  return (
    <>
      <PageHeader
        kicker={tShell('kicker.organisation')}
        title={t('title')}
        description={t('description')}
      />
      <Tabs
        value={current}
        onValueChange={(v) => {
          router.push(`/app/settings/${v}`);
        }}
        className="mb-[16px]"
      >
        <TabsList aria-label={t('title')} className="max-w-full overflow-x-auto overflow-y-hidden">
          {tabs.map((k) => (
            <TabsTrigger key={k} value={k}>
              {t(`tabs.${k}`)}
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>
      {current === 'org' ? (
        <OrgSettings key={membership?.orgId ?? 'none'} />
      ) : current === 'members' ? (
        <MembersSettings />
      ) : current === 'partners' ? (
        <PartnersSettings />
      ) : (
        <ProfileSettings />
      )}
    </>
  );
}

// ── Organisation ──

function OrgSettings() {
  const t = useTranslations('settings.org');
  const tKind = useTranslations('shell.orgKind');
  const tAuto = useTranslations('lots.create.autosave');
  const errorText = useErrorText();
  const params = useSearchParams();
  const { membership } = useActiveMembership();
  const update = useOrgCommand('org.update');
  const [name, setName] = useState(membership?.orgName ?? '');
  const [kinds, setKinds] = useState<OrgKind[]>(membership?.kinds ?? []);
  const [district, setDistrict] = useState(membership?.district ?? '');
  const [state, setState] = useState(membership?.state ?? '');
  const [gstin, setGstin] = useState(membership?.gstin ?? '');
  const [save, setSave] = useState<SaveState>('idle');
  const [savedAt, setSavedAt] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [creating, setCreating] = useState(params.get('new') === '1');

  const submit = async () => {
    setError(null);
    setSave('saving');
    try {
      await update.mutateAsync({
        name: name.trim(),
        kinds,
        ...(district.trim() && { district: district.trim() }),
        ...(state.trim() && { state: state.trim() }),
        ...(gstin.trim() ? { gstin: gstin.trim().toUpperCase() } : {}),
      });
      setSavedAt(formatStamp(new Date().toISOString()).split(' · ')[1] ?? '');
      setSave('saved');
    } catch (e) {
      setSave('error');
      setError(errorText(e).text);
    }
  };

  return (
    <Card className="max-w-[720px]">
      <div className="grid gap-[14px] sm:grid-cols-2">
        <FormField className="sm:col-span-2" label={t('name')} required>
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
        <fieldset className="sm:col-span-2">
          <legend className="mb-[6px] text-text-sm font-medium text-fg">{t('kinds')}</legend>
          <div className="flex flex-wrap gap-[14px]">
            {KINDS.map((k) => (
              <label key={k} className="flex items-center gap-[6px] text-text-sm text-fg">
                <Checkbox
                  checked={kinds.includes(k)}
                  onCheckedChange={(c) => {
                    setKinds(c === true ? [...kinds, k] : kinds.filter((x) => x !== k));
                  }}
                />
                {tKind(k)}
              </label>
            ))}
          </div>
        </fieldset>
        <FormField label={t('district')}>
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
        <FormField label={t('state')}>
          {(a11y) => (
            <Input
              {...a11y}
              value={state}
              maxLength={80}
              onChange={(e) => {
                setState(e.target.value);
              }}
            />
          )}
        </FormField>
        <FormField label={t('gstin')} hint={t('optional')}>
          {(a11y) => (
            <Input
              {...a11y}
              className="font-mono uppercase"
              value={gstin}
              maxLength={15}
              onChange={(e) => {
                setGstin(e.target.value);
              }}
            />
          )}
        </FormField>
        <FormField label={t('slug')} hint={t('slugHint')}>
          {(a11y) => (
            <Input {...a11y} className="font-mono" readOnly value={membership?.orgSlug ?? ''} />
          )}
        </FormField>
      </div>
      <ErrorMessage>{error}</ErrorMessage>
      <div className="mt-[16px] flex items-center justify-end gap-[12px]">
        <SaveReadout
          state={save}
          savingLabel={tAuto('saving')}
          savedLabel={tAuto('saved', { time: savedAt })}
          failedLabel={tAuto('failed')}
          onRetry={() => void submit()}
          className="mr-auto"
        />
        <Button
          disabled={!name.trim() || kinds.length === 0}
          loading={update.isPending}
          onClick={() => void submit()}
        >
          {t('save')}
        </Button>
      </div>
      <NewOrgDialog open={creating} onOpenChange={setCreating} />
    </Card>
  );
}

function NewOrgDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
}) {
  const t = useTranslations('settings.org');
  const tKind = useTranslations('shell.orgKind');
  const tCommon = useTranslations('common');
  const errorText = useErrorText();
  const create = useOrgCommand('org.create');
  const [name, setName] = useState('');
  const [kinds, setKinds] = useState<OrgKind[]>([]);
  const [error, setError] = useState<string | null>(null);
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t('newTitle')}</DialogTitle>
        </DialogHeader>
        <FormField label={t('name')} required>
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
        <fieldset>
          <legend className="mb-[6px] text-text-sm font-medium text-fg">{t('kinds')}</legend>
          <div className="flex flex-wrap gap-[14px]">
            {KINDS.map((k) => (
              <label key={k} className="flex items-center gap-[6px] text-text-sm text-fg">
                <Checkbox
                  checked={kinds.includes(k)}
                  onCheckedChange={(c) => {
                    setKinds(c === true ? [...kinds, k] : kinds.filter((x) => x !== k));
                  }}
                />
                {tKind(k)}
              </label>
            ))}
          </div>
        </fieldset>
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
            disabled={!name.trim() || kinds.length === 0}
            loading={create.isPending}
            onClick={() => {
              setError(null);
              create.mutate(
                { name: name.trim(), kinds },
                {
                  onSuccess: () => {
                    notify.success(t('created', { name: name.trim() }));
                    onOpenChange(false);
                  },
                  onError: (e) => {
                    setError(errorText(e).text);
                  },
                },
              );
            }}
          >
            {t('newConfirm')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ── Members ──

type Member = NonNullable<ReturnType<typeof useMembers>['data']>['items'][number];

function RoleChecks({ value, onChange }: { value: Role[]; onChange: (r: Role[]) => void }) {
  const tRole = useTranslations('shell.role');
  return (
    <div className="grid grid-cols-2 gap-[8px]">
      {ROLES.map((r) => (
        <label key={r} className="flex items-center gap-[6px] text-text-sm text-fg">
          <Checkbox
            checked={value.includes(r)}
            onCheckedChange={(c) => {
              onChange(c === true ? [...value, r] : value.filter((x) => x !== r));
            }}
          />
          {tRole(r)}
        </label>
      ))}
    </div>
  );
}

function MembersSettings() {
  const t = useTranslations('settings.members');
  const wide = useMinWidth(768);
  const tRole = useTranslations('shell.role');
  const me = useMe();
  const q = useMembers();
  const [inviting, setInviting] = useState(false);
  const [editing, setEditing] = useState<Member | null>(null);
  const [suspending, setSuspending] = useState<Member | null>(null);
  const myId = me.data?.user.id;

  const columns: ColumnDef<Member>[] = [
    {
      id: 'name',
      header: () => t('columns.name'),
      cell: ({ row }) => (
        <span className="flex min-w-0 flex-col">
          <span className="truncate text-fg">
            {row.original.name}
            {row.original.userId === myId && <span className="text-fg-muted"> · {t('you')}</span>}
          </span>
          <span className="truncate text-text-xs text-fg-muted">{row.original.email}</span>
        </span>
      ),
    },
    {
      id: 'roles',
      header: () => t('columns.roles'),
      cell: ({ row }) => (
        <span className="text-text-xs text-fg">
          {row.original.roles.map((r) => tRole(r)).join(', ')}
        </span>
      ),
    },
    {
      id: 'status',
      meta: { width: '110px' },
      header: () => t('columns.status'),
      cell: ({ row }) => (
        <span
          className={cn(
            'inline-flex h-[22px] items-center rounded-sm border px-[8px] text-text-xs font-medium',
            row.original.status === 'ACTIVE'
              ? 'border-ok-border bg-ok-bg text-ok-fg'
              : 'border-neutral-border bg-neutral-bg text-neutral-fg',
          )}
        >
          {t(`status.${row.original.status}`)}
        </span>
      ),
    },
    {
      id: 'actions',
      meta: { width: '210px' },
      header: () => <span className="sr-only">{t('editRoles')}</span>,
      cell: ({ row }) =>
        row.original.userId === myId || row.original.status !== 'ACTIVE' ? null : (
          <span className="flex justify-end gap-[6px]">
            <Button
              size="sm"
              variant="ghost"
              onClick={() => {
                setEditing(row.original);
              }}
            >
              {t('editRoles')}
            </Button>
            <Button
              size="sm"
              variant="ghost"
              className="text-bad-fg"
              onClick={() => {
                setSuspending(row.original);
              }}
            >
              {t('suspend')}
            </Button>
          </span>
        ),
    },
  ];

  return (
    <>
      <div className="mb-[12px] flex justify-end">
        <Button
          onClick={() => {
            setInviting(true);
          }}
        >
          {t('invite')}
        </Button>
      </div>
      <QueryBoundary query={q} skeleton={<CardSkeleton lines={5} />}>
        <DataTable
          caption={t('columns.name')}
          data={q.data?.items ?? []}
          columns={columns}
          getRowId={(m) => m.membershipId}
          hiddenColumns={wide ? [] : ['roles']}
        />
      </QueryBoundary>
      <InviteDialog open={inviting} onOpenChange={setInviting} />
      {editing && (
        <RolesDialog
          member={editing}
          onClose={() => {
            setEditing(null);
          }}
        />
      )}
      {suspending && (
        <SuspendDialog
          member={suspending}
          onClose={() => {
            setSuspending(null);
          }}
        />
      )}
    </>
  );
}

function InviteDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
}) {
  const t = useTranslations('settings.members');
  const tCommon = useTranslations('common');
  const errorText = useErrorText();
  const invite = useOrgCommand('member.invite');
  const [email, setEmail] = useState('');
  const [roles, setRoles] = useState<Role[]>([]);
  const [link, setLink] = useState<{ url: string; expiresAt: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const close = () => {
    onOpenChange(false);
    setEmail('');
    setRoles([]);
    setLink(null);
    setError(null);
  };
  const absolute = link ? `${window.location.origin}${link.url}` : '';
  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        if (!o) close();
      }}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t('inviteDialog.title')}</DialogTitle>
        </DialogHeader>
        {link ? (
          <div className="flex flex-col gap-[10px]">
            <p className="text-text-sm text-fg">
              {t('inviteLink', { date: formatDate(link.expiresAt) })}
            </p>
            <div className="flex gap-[6px]">
              <Input
                readOnly
                className="font-mono text-[12px]"
                value={absolute}
                aria-label={t('copyLink')}
              />
              <Button
                variant="secondary"
                icon={<Copy aria-hidden />}
                onClick={() => {
                  void navigator.clipboard
                    .writeText(absolute)
                    .then(() => notify.success(t('copied')));
                }}
              >
                {t('copyLink')}
              </Button>
            </div>
          </div>
        ) : (
          <div className="flex flex-col gap-[14px]">
            <FormField label={t('inviteDialog.email')} hint={t('emailOptional')}>
              {(a11y) => (
                <Input
                  {...a11y}
                  type="email"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                  }}
                />
              )}
            </FormField>
            <fieldset>
              <legend className="mb-[6px] text-text-sm font-medium text-fg">
                {t('inviteDialog.roles')}
              </legend>
              <RoleChecks value={roles} onChange={setRoles} />
            </fieldset>
            <ErrorMessage>{error}</ErrorMessage>
          </div>
        )}
        <DialogFooter>
          <Button variant="secondary" onClick={close}>
            {link ? tCommon('close') : tCommon('cancel')}
          </Button>
          {!link && (
            <Button
              disabled={roles.length === 0}
              loading={invite.isPending}
              onClick={() => {
                setError(null);
                invite.mutate(
                  { roles, ...(email.trim() && { email: email.trim() }) },
                  {
                    onSuccess: (res) => {
                      setLink({ url: res.data.url, expiresAt: res.data.expiresAt });
                      if (res.data.email) notify.success(t('invited', { email: res.data.email }));
                    },
                    onError: (e) => {
                      setError(errorText(e).text);
                    },
                  },
                );
              }}
            >
              {t('inviteDialog.confirm')}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function RolesDialog({ member, onClose }: { member: Member; onClose: () => void }) {
  const t = useTranslations('settings.members');
  const tCommon = useTranslations('common');
  const errorText = useErrorText();
  const update = useOrgCommand('member.updateRoles');
  const [roles, setRoles] = useState<Role[]>(member.roles);
  const [error, setError] = useState<string | null>(null);
  return (
    <Dialog
      open
      onOpenChange={(o) => {
        if (!o) onClose();
      }}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t('rolesTitle', { name: member.name })}</DialogTitle>
        </DialogHeader>
        <RoleChecks value={roles} onChange={setRoles} />
        <ErrorMessage>{error}</ErrorMessage>
        <DialogFooter>
          <Button variant="secondary" onClick={onClose}>
            {tCommon('cancel')}
          </Button>
          <Button
            disabled={roles.length === 0}
            loading={update.isPending}
            onClick={() => {
              update.mutate(
                { userId: member.userId, roles },
                {
                  onSuccess: () => {
                    notify.success(t('rolesSaved'));
                    onClose();
                  },
                  onError: (e) => {
                    setError(errorText(e).text);
                  },
                },
              );
            }}
          >
            {t('saveRoles')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function SuspendDialog({ member, onClose }: { member: Member; onClose: () => void }) {
  const t = useTranslations('settings.members');
  const tOrg = useTranslations('settings.org');
  const tCommon = useTranslations('common');
  const errorText = useErrorText();
  const suspend = useOrgCommand('member.suspend');
  const [typed, setTyped] = useState('');
  const [error, setError] = useState<string | null>(null);
  const share = typedShare(member.name, typed);
  const exact = typed === member.name;
  return (
    <Dialog
      open
      onOpenChange={(o) => {
        if (!o) onClose();
      }}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t('suspendTitle', { name: member.name })}</DialogTitle>
          <DialogDescription>{t('suspendBody')}</DialogDescription>
        </DialogHeader>
        <FormField label={tOrg('typeToConfirm', { name: member.name })}>
          {(a11y) => (
            <Input
              {...a11y}
              autoComplete="off"
              value={typed}
              onChange={(e) => {
                setTyped(e.target.value);
              }}
            />
          )}
        </FormField>
        <ErrorMessage>{error}</ErrorMessage>
        <DialogFooter>
          <Button variant="secondary" onClick={onClose}>
            {tCommon('cancel')}
          </Button>
          <Button
            variant="danger"
            disabled={!exact}
            loading={suspend.isPending}
            className="relative overflow-hidden"
            onClick={() => {
              suspend.mutate(
                { userId: member.userId },
                {
                  onSuccess: () => {
                    notify.success(t('suspended', { name: member.name }));
                    onClose();
                  },
                  onError: (e) => {
                    setError(errorText(e).text);
                  },
                },
              );
            }}
          >
            {/* The button fills left → right as the typed characters match (transform only). */}
            <span
              aria-hidden
              data-testid="confirm-fill"
              className="absolute inset-0 origin-left bg-bad-fg/25 transition-transform duration-[var(--dur-1)]"
              style={{ transform: `scaleX(${String(exact ? 1 : share)})` }}
            />
            <span className="relative">{t('suspend')}</span>
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ── Partners ──

type Link_ = NonNullable<ReturnType<typeof usePartners>['data']>['items'][number];

function PartnersSettings() {
  const t = useTranslations('settings.partners');
  const tKind = useTranslations('shell.orgKind');
  const errorText = useErrorText();
  const q = usePartners();
  const respond = useOrgCommand('partner.respond');
  const revoke = useOrgCommand('partner.revoke');
  const [requesting, setRequesting] = useState(false);
  const items = q.data?.items ?? [];
  const incoming = items.filter((l) => l.status === 'PENDING' && l.direction === 'INCOMING');
  const outgoing = items.filter((l) => l.status === 'PENDING' && l.direction === 'OUTGOING');
  const active = items.filter((l) => l.status === 'ACTIVE');
  const tCommon = useTranslations('common');
  const fail = (e: unknown) => {
    const { text, code } = errorText(e);
    notify.error(text, code, tCommon('copyCode'));
  };

  const row = (l: Link_, actions: ReactNode) => (
    <li
      key={l.id}
      className="flex flex-wrap items-center gap-[10px] border-b border-divider py-[10px] last:border-b-0"
    >
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="truncate text-text-sm font-medium text-fg">{l.partner.name}</span>
        <span className="truncate text-text-xs text-fg-muted">
          {l.partner.kinds.map((k) => tKind(k)).join(', ')} ·{' '}
          <span className="font-mono">{l.partner.slug}</span>
          {l.decidedAt && ` · ${t('since', { date: formatDate(l.decidedAt) })}`}
        </span>
      </span>
      <span className="flex gap-[6px]">{actions}</span>
    </li>
  );
  const section = (title: string, list: Link_[], actions: (l: Link_) => ReactNode) => (
    <Card>
      <CardHeader title={title} />
      {list.length === 0 ? (
        <p className="text-text-sm text-fg-muted">{t('empty')}</p>
      ) : (
        <ul>{list.map((l) => row(l, actions(l)))}</ul>
      )}
    </Card>
  );

  return (
    <QueryBoundary query={q} skeleton={<CardSkeleton lines={6} />}>
      <div className="mb-[12px] flex justify-end">
        <Button
          onClick={() => {
            setRequesting(true);
          }}
        >
          {t('request')}
        </Button>
      </div>
      <div className="grid gap-[16px] lg:grid-cols-2">
        {section(t('incoming'), incoming, (l) => (
          <>
            <Button
              size="sm"
              variant="secondary"
              onClick={() => {
                respond.mutate(
                  { linkId: l.id, accept: false },
                  { onSuccess: () => notify.success(t('declined')), onError: fail },
                );
              }}
            >
              {t('decline')}
            </Button>
            <Button
              size="sm"
              onClick={() => {
                respond.mutate(
                  { linkId: l.id, accept: true },
                  {
                    onSuccess: () => notify.success(t('accepted', { name: l.partner.name })),
                    onError: fail,
                  },
                );
              }}
            >
              {t('accept')}
            </Button>
          </>
        ))}
        {section(t('outgoing'), outgoing, (l) => (
          <Button
            size="sm"
            variant="ghost"
            onClick={() => {
              revoke.mutate(
                { linkId: l.id },
                {
                  onSuccess: () => notify.success(t('revoked', { name: l.partner.name })),
                  onError: fail,
                },
              );
            }}
          >
            {t('revoke')}
          </Button>
        ))}
        <div className="lg:col-span-2">
          {section(t('active'), active, (l) => (
            <Button
              size="sm"
              variant="ghost"
              className="text-bad-fg"
              onClick={() => {
                revoke.mutate(
                  { linkId: l.id },
                  {
                    onSuccess: () => notify.success(t('revoked', { name: l.partner.name })),
                    onError: fail,
                  },
                );
              }}
            >
              {t('revoke')}
            </Button>
          ))}
        </div>
      </div>
      <PartnerRequestDialog open={requesting} onOpenChange={setRequesting} />
    </QueryBoundary>
  );
}

function PartnerRequestDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
}) {
  const t = useTranslations('settings.partners');
  const tCommon = useTranslations('common');
  const errorText = useErrorText();
  const request = useOrgCommand('partner.request');
  const [slug, setSlug] = useState('');
  const [error, setError] = useState<string | null>(null);
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t('requestTitle')}</DialogTitle>
        </DialogHeader>
        <FormField label={t('slug')} hint={t('slugHint')} required>
          {(a11y) => (
            <Input
              {...a11y}
              className="font-mono"
              value={slug}
              onChange={(e) => {
                setSlug(e.target.value);
              }}
            />
          )}
        </FormField>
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
            disabled={!slug.trim()}
            loading={request.isPending}
            onClick={() => {
              setError(null);
              request.mutate(
                { orgSlug: slug.trim() },
                {
                  onSuccess: () => {
                    notify.success(t('requested', { name: slug.trim() }));
                    onOpenChange(false);
                    setSlug('');
                  },
                  onError: (e) => {
                    setError(errorText(e).text);
                  },
                },
              );
            }}
          >
            {t('confirm')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ── Profile ──

function ProfileSettings() {
  const t = useTranslations('settings.profile');
  const tTabs = useTranslations('settings.tabs');
  const tLang = useTranslations('shell.language');
  const me = useMe();
  const profile = useProfileUpdate();
  const tour = useTour();
  const router = useRouter();
  const pathname = usePathname();
  const locale = useLocale();
  const { membership } = useActiveMembership();
  const voice = me.data?.user.voiceEnabled ?? true;
  const saved = () => notify.success(t('saved'));

  const row = (label: ReactNode, control: ReactNode, hint?: ReactNode) => (
    <div className="flex flex-wrap items-center justify-between gap-x-[16px] gap-y-[8px] border-b border-divider py-[12px] last:border-b-0">
      <div className="min-w-0">
        <p className="text-text-sm text-fg">{label}</p>
        {hint && <p className="text-text-xs text-fg-muted">{hint}</p>}
      </div>
      {control}
    </div>
  );

  return (
    <Card className="max-w-[720px]" aria-label={tTabs('profile')}>
      <CardHeader title={tTabs('profile')} />
      {row(
        t('appearance'),
        <ThemeToggle
          variant="segmented"
          onPersist={(theme) => {
            profile.mutate({ theme }, { onSuccess: saved });
          }}
        />,
      )}
      {row(
        t('language'),
        <div
          role="group"
          aria-label={t('language')}
          className="flex overflow-hidden rounded-md border border-border"
        >
          {(['en', 'hi', 'mr'] as const).map((l) => (
            <button
              key={l}
              type="button"
              lang={l}
              aria-pressed={locale === l}
              onClick={() => {
                profile.mutate({ locale: l });
                router.replace(pathname, { locale: l });
              }}
              className={cn(
                'h-[30px] px-[10px] text-text-xs pointer-coarse:h-[44px]',
                locale === l ? 'bg-fg text-bg-canvas' : 'text-fg hover:bg-bg-subtle',
              )}
            >
              {tLang(`${l}Name`)}
            </button>
          ))}
        </div>,
      )}
      {row(
        t('voice'),
        <Switch
          aria-label={t('voice')}
          checked={voice}
          onCheckedChange={(v) => {
            profile.mutate({ voiceEnabled: v }, { onSuccess: saved });
          }}
        />,
        t('voiceHint'),
      )}
      {membership?.isSandbox &&
        row(
          t('tour'),
          <Button
            variant="secondary"
            size="sm"
            onClick={() => {
              tour.restart();
              notify.success(t('tourRestarted'));
              router.push('/app');
            }}
          >
            {t('restartTour')}
          </Button>,
        )}
      <p className="mt-[12px] text-text-xs text-fg-muted">{t('voiceNote')}</p>
    </Card>
  );
}
