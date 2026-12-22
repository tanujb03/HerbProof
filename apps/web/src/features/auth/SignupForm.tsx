'use client';

// /signup (screen 03): account + organisation in one form. Better Auth creates the user and the
// session; then `org.create` makes the workspace (the creator becomes its admin) and the MI-19 wipe
// lands on /app/onboarding.
import { zodResolver } from '@hookform/resolvers/zod';
import { useQueryClient } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';

import {
  AuthHeading,
  AuthSubmit,
  FormBanner,
  PasswordInput,
  PasswordMeter,
  useBannerFocus,
} from '@/components/auth/AuthParts';
import { FormField } from '@/components/domain/FormField';
import { useResinWipe } from '@/components/motion/ResinWipe';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { ApiError, apiCommand } from '@/lib/api/client';
import { useIdempotencyKey } from '@/lib/api/hooks';
import { setOrgId } from '@/lib/api/orgStore';
import { auth, authErrorKey } from '@/lib/auth/client';
import { commandBus } from '@/lib/commandBus';
import { Link, useRouter } from '@/lib/i18n/navigation';
import { ORG_TYPES, orgTypeToKinds, SignupForm as SignupSchema } from '@herbproof/shared';

import { useFieldError } from './useFieldError';

export function SignupForm() {
  const t = useTranslations('auth');
  const tErr = useTranslations('errors');
  const fieldError = useFieldError();
  const router = useRouter();
  const qc = useQueryClient();
  const wipe = useResinWipe();
  const [idemKey] = useIdempotencyKey();
  const [banner, setBanner] = useState<string | null>(null);
  // The account may exist already from an earlier attempt whose org.create failed: don't sign up twice.
  const [accountReady, setAccountReady] = useState(false);
  const bannerRef = useBannerFocus(banner);
  const form = useForm({
    resolver: zodResolver(SignupSchema),
    defaultValues: { name: '', email: '', password: '', orgName: '', orgType: undefined },
    mode: 'onTouched',
  });
  const { errors, isSubmitting } = form.formState;
  const password = useWatch({ control: form.control, name: 'password' });

  const onSubmit = form.handleSubmit(async (v) => {
    setBanner(null);
    if (!accountReady) {
      let res: Awaited<ReturnType<typeof auth.signUp>>;
      try {
        res = await auth.signUp({ name: v.name, email: v.email, password: v.password });
      } catch {
        setBanner(t('errors.unreachable'));
        return;
      }
      if (res.error) {
        setBanner(t(`errors.${authErrorKey(res.error, 'signup')}`));
        return;
      }
      setAccountReady(true);
    }
    try {
      const { data, receipt } = await apiCommand(
        'org.create',
        { name: v.orgName, kinds: orgTypeToKinds(v.orgType) },
        { idempotencyKey: idemKey },
      );
      commandBus.emit({ name: 'org.create', receipt });
      setOrgId(data.org.id);
      qc.clear();
      await wipe(() => {
        router.push('/app/onboarding');
      });
    } catch (e) {
      setBanner(
        e instanceof ApiError && tErr.has(e.code as 'E_VALIDATION')
          ? tErr(e.code as 'E_VALIDATION')
          : t('errors.generic'),
      );
    }
  });

  return (
    <form onSubmit={(e) => void onSubmit(e)} noValidate className="flex flex-col gap-[16px]">
      <AuthHeading title={t('signup.title')} sub={t('signup.sub')} />
      {banner && <FormBanner ref={bannerRef}>{banner}</FormBanner>}
      <FormField label={t('fields.name')} labelStyle="mono" error={fieldError(errors.name)}>
        {(a11y) => <Input autoComplete="name" {...a11y} {...form.register('name')} />}
      </FormField>
      <FormField label={t('fields.email')} labelStyle="mono" error={fieldError(errors.email)}>
        {(a11y) => (
          <Input
            type="email"
            autoComplete="email"
            readOnly={accountReady}
            {...a11y}
            {...form.register('email')}
          />
        )}
      </FormField>
      <FormField label={t('fields.password')} labelStyle="mono" error={fieldError(errors.password)}>
        {(a11y) => (
          <>
            <PasswordInput
              autoComplete="new-password"
              readOnly={accountReady}
              {...a11y}
              {...form.register('password')}
            />
            <PasswordMeter password={password} />
          </>
        )}
      </FormField>
      <FormField label={t('fields.orgName')} labelStyle="mono" error={fieldError(errors.orgName)}>
        {(a11y) => <Input autoComplete="organization" {...a11y} {...form.register('orgName')} />}
      </FormField>
      <FormField label={t('fields.orgType')} labelStyle="mono" error={fieldError(errors.orgType)}>
        {(a11y) => (
          <Controller
            control={form.control}
            name="orgType"
            render={({ field }) => (
              <Select value={field.value} onValueChange={field.onChange}>
                <SelectTrigger {...a11y} onBlur={field.onBlur} className="w-full">
                  <SelectValue placeholder={t('orgTypePlaceholder')} />
                </SelectTrigger>
                <SelectContent>
                  {ORG_TYPES.map((o) => (
                    <SelectItem key={o} value={o}>
                      {t(`orgTypes.${o}`)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          />
        )}
      </FormField>
      <AuthSubmit pending={isSubmitting}>{t('signup.submit')}</AuthSubmit>
      <p className="text-text-sm text-fg-muted">
        {t('signup.haveAccount')}{' '}
        <Link href="/login" className="font-medium text-fg underline-offset-[3px] hover:underline">
          {t('signup.signIn')}
        </Link>
      </p>
    </form>
  );
}
