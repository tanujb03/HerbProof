'use client';

// /invite/[token] (screen 04). States: valid + signed in with the matching email (one button), valid
// + signed out (locked email, new account or existing account), valid + signed in as someone else
// (resin warning + sign out), expired, already used, invalid. Accept = Better Auth (if needed) →
// `invite.accept` → /app/onboarding for a first workspace, else /app (MI-07 press, MI-19 wipe).
import { zodResolver } from '@hookform/resolvers/zod';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';

import {
  AuthSubmit,
  FormBanner,
  PasswordInput,
  PasswordMeter,
  useBannerFocus,
} from '@/components/auth/AuthParts';
import { FormField } from '@/components/domain/FormField';
import { Readout } from '@/components/domain/Readout';
import { StatusBadge } from '@/components/domain/StatusBadge';
import { useResinWipe } from '@/components/motion/ResinWipe';
import { Scramble } from '@/components/motion/Scramble';
import { SkeletonBlock } from '@/components/states/Skeletons';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ApiError, apiCommand, apiQuery } from '@/lib/api/client';
import { useIdempotencyKey } from '@/lib/api/hooks';
import { setOrgId } from '@/lib/api/orgStore';
import { auth, authClient, authErrorKey } from '@/lib/auth/client';
import { commandBus } from '@/lib/commandBus';
import { formatDate } from '@/lib/format/date';
import { Link, useRouter } from '@/lib/i18n/navigation';
import { InviteAccountForm, PublicInviteOutput } from '@herbproof/shared';

import { useFieldError } from './useFieldError';

import type { z } from 'zod';

type Invite = z.infer<typeof PublicInviteOutput>;

async function fetchInvite(token: string): Promise<Invite | null> {
  const res = await fetch(`/api/public/invites/${encodeURIComponent(token)}`, {
    headers: { Accept: 'application/json' },
  });
  if (res.status === 404) return null;
  const body = (await res.json()) as { ok: boolean; data?: unknown };
  if (!res.ok || !body.ok) throw new Error(`HTTP ${String(res.status)}`);
  return PublicInviteOutput.parse(body.data);
}

export function InviteAccept({ token }: { token: string }) {
  const t = useTranslations('invite');
  const q = useQuery({
    queryKey: ['public.invite', token],
    queryFn: () => fetchInvite(token),
    retry: 1,
  });
  const session = authClient.useSession();

  if (q.isPending || session.isPending)
    return (
      <div className="flex flex-col gap-[16px]" aria-busy>
        <SkeletonBlock className="h-[16px] w-[100px]" />
        <SkeletonBlock className="h-[32px] w-[80%]" />
        <SkeletonBlock className="h-[120px] w-full" />
      </div>
    );

  if (q.error || !q.data)
    return (
      <Message title={t('invalid')}>
        <Button asChild variant="secondary">
          <Link href="/login">{t('goSignIn')}</Link>
        </Button>
      </Message>
    );

  const invite = q.data;
  return (
    <div className="flex flex-col gap-[24px]">
      <InviteHeader invite={invite} />
      {invite.status === 'EXPIRED' ? (
        <div className="flex flex-col items-start gap-[12px]">
          <StatusBadge kind="invite" value="EXPIRED" />
          <p className="text-text-sm text-fg-muted">{t('expired', { name: invite.inviterName })}</p>
        </div>
      ) : invite.status === 'ACCEPTED' ? (
        <div className="flex flex-col items-start gap-[12px]">
          <p className="text-text-sm text-fg">{t('used')}</p>
          <Button asChild variant="secondary">
            <Link href="/login">{t('goSignIn')}</Link>
          </Button>
        </div>
      ) : (
        <AcceptArea
          token={token}
          invite={invite}
          sessionEmail={session.data?.user.email ?? null}
          onSignedOut={() => void session.refetch()}
        />
      )}
    </div>
  );
}

function Message({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <div className="flex flex-col items-start gap-[16px]">
      <p className="font-mono text-[11px] tracking-[0.08em] text-fg-muted">404</p>
      <h1 className="text-text-xl font-semibold text-fg">{title}</h1>
      {children}
    </div>
  );
}

function InviteHeader({ invite }: { invite: Invite }) {
  const t = useTranslations('invite');
  return (
    <>
      <div>
        <p className="font-mono text-[11px] tracking-[0.08em] text-ok-fg">{t('kicker')}</p>
        <h1 className="mt-[8px] text-text-xl text-fg">
          {t.rich('title', {
            org: invite.orgName,
            b: () => (
              <strong className="font-semibold">
                <Scramble text={invite.orgName} />
              </strong>
            ),
          })}
        </h1>
      </div>
      <dl className="flex flex-col divide-y divide-divider rounded-md border border-border bg-bg-card">
        <Readout
          size="md"
          className="px-[16px] py-[12px]"
          label={t('role')}
          value={invite.roles.join(' · ')}
        />
        <Readout
          size="md"
          className="px-[16px] py-[12px]"
          label={t('invitedBy')}
          value={invite.inviterName}
        />
        <Readout
          size="md"
          className="px-[16px] py-[12px]"
          label={t('expires')}
          value={formatDate(invite.expiresAt).toUpperCase()}
        />
      </dl>
    </>
  );
}

function AcceptArea({
  token,
  invite,
  sessionEmail,
  onSignedOut,
}: {
  token: string;
  invite: Invite;
  sessionEmail: string | null;
  onSignedOut: () => void;
}) {
  const t = useTranslations('invite');
  const tAuth = useTranslations('auth');
  const tErr = useTranslations('errors');
  const fieldError = useFieldError();
  const router = useRouter();
  const qc = useQueryClient();
  const wipe = useResinWipe();
  const [idemKey] = useIdempotencyKey();
  const [banner, setBanner] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const bannerRef = useBannerFocus(banner);

  const lockedEmail = invite.email;
  const matches =
    sessionEmail !== null &&
    (lockedEmail === null || sessionEmail.toLowerCase() === lockedEmail.toLowerCase());

  const form = useForm({
    resolver: zodResolver(InviteAccountForm),
    defaultValues: {
      mode: 'new' as 'new' | 'existing',
      email: lockedEmail ?? '',
      name: '',
      password: '',
    },
    mode: 'onTouched',
  });
  const { errors, isSubmitting } = form.formState;
  const password = useWatch({ control: form.control, name: 'password' });
  const mode = useWatch({ control: form.control, name: 'mode' });
  const setMode = (m: 'new' | 'existing') => {
    form.setValue('mode', m);
  };

  async function accept() {
    // Was this the user's first workspace? Decides onboarding vs My Work.
    const before = await apiQuery('me', {}).catch(() => null);
    const first = (before?.memberships.filter((m) => m.status === 'ACTIVE').length ?? 0) === 0;
    try {
      const { data, receipt } = await apiCommand(
        'invite.accept',
        { token },
        { idempotencyKey: idemKey },
      );
      commandBus.emit({ name: 'invite.accept', receipt });
      setOrgId(data.orgId);
      qc.clear();
      await wipe(() => {
        router.push(first ? '/app/onboarding' : '/app');
      });
    } catch (e) {
      setBanner(
        e instanceof ApiError && tErr.has(e.code as 'E_VALIDATION')
          ? tErr(e.code as 'E_VALIDATION')
          : tAuth('errors.generic'),
      );
    }
  }

  if (sessionEmail !== null && !matches)
    return (
      <div className="flex flex-col gap-[16px]">
        <div
          role="alert"
          className="rounded-md border border-warn-border bg-warn-bg px-[12px] py-[10px] text-text-sm text-fg"
        >
          {t('wrongAccount', { current: sessionEmail, email: lockedEmail ?? '' })}
        </div>
        <Button
          variant="secondary"
          size="lg"
          className="w-full"
          loading={busy}
          onClick={() => {
            setBusy(true);
            void authClient.signOut().finally(() => {
              setBusy(false);
              qc.clear();
              onSignedOut();
            });
          }}
        >
          {t('signOutContinue')}
        </Button>
      </div>
    );

  if (matches)
    return (
      <div className="flex flex-col gap-[16px]">
        {banner && <FormBanner ref={bannerRef}>{banner}</FormBanner>}
        <Button
          variant="accent"
          size="lg"
          className="w-full"
          loading={busy}
          onClick={() => {
            setBusy(true);
            void accept().finally(() => {
              setBusy(false);
            });
          }}
        >
          {t('acceptContinue')} <span aria-hidden>→</span>
        </Button>
      </div>
    );

  const onSubmit = form.handleSubmit(async (v) => {
    setBanner(null);
    try {
      const res =
        mode === 'new'
          ? await auth.signUp({
              email: v.email,
              name: v.name,
              password: v.password,
            })
          : await auth.signIn({ email: v.email, password: v.password });
      if (res.error) {
        const key = authErrorKey(res.error, mode === 'new' ? 'signup' : 'login');
        if (key === 'exists') setMode('existing');
        setBanner(tAuth(`errors.${key}`));
        return;
      }
    } catch {
      setBanner(tAuth('errors.unreachable'));
      return;
    }
    await accept();
  });

  return (
    <form onSubmit={(e) => void onSubmit(e)} noValidate className="flex flex-col gap-[16px]">
      {banner && <FormBanner ref={bannerRef}>{banner}</FormBanner>}
      <FormField label={tAuth('fields.email')} labelStyle="mono" error={fieldError(errors.email)}>
        {(a11y) => (
          <Input
            type="email"
            autoComplete="email"
            readOnly={lockedEmail !== null}
            {...a11y}
            {...form.register('email')}
          />
        )}
      </FormField>
      {mode === 'new' && (
        <FormField label={tAuth('fields.name')} labelStyle="mono" error={fieldError(errors.name)}>
          {(a11y) => <Input autoComplete="name" {...a11y} {...form.register('name')} />}
        </FormField>
      )}
      <FormField
        label={tAuth('fields.password')}
        labelStyle="mono"
        error={fieldError(errors.password)}
      >
        {(a11y) => (
          <>
            <PasswordInput
              autoComplete={mode === 'new' ? 'new-password' : 'current-password'}
              {...a11y}
              {...form.register('password')}
            />
            {mode === 'new' && <PasswordMeter password={password} />}
          </>
        )}
      </FormField>
      <AuthSubmit pending={isSubmitting} variant="accent">
        {t('accept')}
      </AuthSubmit>
      <button
        type="button"
        onClick={() => {
          setBanner(null);
          form.clearErrors();
          setMode(mode === 'new' ? 'existing' : 'new');
        }}
        className="self-start text-text-sm text-fg-muted underline-offset-[3px] hover:text-fg hover:underline"
      >
        {mode === 'new' ? t('haveAccount') : t('newAccount')}
      </button>
    </form>
  );
}
