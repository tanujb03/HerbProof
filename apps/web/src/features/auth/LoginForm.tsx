'use client';

// /login (screen 03): email + password, wrong-credentials banner with focus, 429 copy, cold helper,
// `?next=` redirect (same-site only) else /app, through the MI-19 resin wipe.
import { zodResolver } from '@hookform/resolvers/zod';
import { useQueryClient } from '@tanstack/react-query';
import { useSearchParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { useForm } from 'react-hook-form';

import {
  AuthHeading,
  AuthSubmit,
  FormBanner,
  OrDivider,
  PasswordInput,
  useBannerFocus,
} from '@/components/auth/AuthParts';
import { FormField } from '@/components/domain/FormField';
import { useResinWipe } from '@/components/motion/ResinWipe';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { auth, authErrorKey } from '@/lib/auth/client';
import { Link, useRouter } from '@/lib/i18n/navigation';
import { LoginForm as LoginSchema, safeNextPath } from '@herbproof/shared';

import { useFieldError } from './useFieldError';

export function LoginForm() {
  const t = useTranslations('auth');
  const fieldError = useFieldError();
  const router = useRouter();
  const params = useSearchParams();
  const qc = useQueryClient();
  const wipe = useResinWipe();
  const [banner, setBanner] = useState<string | null>(null);
  const bannerRef = useBannerFocus(banner);
  const form = useForm({
    resolver: zodResolver(LoginSchema),
    defaultValues: { email: '', password: '' },
    mode: 'onTouched',
  });
  const { errors, isSubmitting, dirtyFields } = form.formState;

  const onSubmit = form.handleSubmit(async (values) => {
    setBanner(null);
    let res: Awaited<ReturnType<typeof auth.signIn>>;
    try {
      res = await auth.signIn(values);
    } catch {
      setBanner(t('errors.unreachable'));
      return;
    }
    if (res.error) {
      setBanner(t(`errors.${authErrorKey(res.error, 'login')}`));
      return;
    }
    qc.clear();
    const next = safeNextPath(params.get('next'));
    await wipe(() => {
      router.push(next);
    });
  });

  return (
    <form onSubmit={(e) => void onSubmit(e)} noValidate className="flex flex-col gap-[16px]">
      <AuthHeading title={t('login.title')} sub={t('login.sub')} />
      {banner && <FormBanner ref={bannerRef}>{banner}</FormBanner>}
      <FormField
        label={t('fields.email')}
        labelStyle="mono"
        error={fieldError(errors.email)}
        valid={Boolean(dirtyFields.email) && !errors.email && form.getFieldState('email').isTouched}
      >
        {(a11y) => (
          <Input type="email" autoComplete="email" {...a11y} {...form.register('email')} />
        )}
      </FormField>
      <FormField
        label={t('fields.password')}
        labelStyle="mono"
        error={fieldError(errors.password)}
        aside={
          <Link href="/forgot" className="mb-[6px] text-text-xs text-fg-muted hover:text-fg">
            {t('login.forgot')}
          </Link>
        }
      >
        {(a11y) => (
          <PasswordInput autoComplete="current-password" {...a11y} {...form.register('password')} />
        )}
      </FormField>
      <AuthSubmit pending={isSubmitting}>{t('login.submit')}</AuthSubmit>
      <OrDivider label={t('login.or')} />
      <Button asChild variant="secondary" size="lg" className="w-full">
        <Link href="/sandbox">{t('login.sandbox')}</Link>
      </Button>
      <p className="mt-[24px] text-text-sm text-fg-muted">
        {t('login.newHere')}{' '}
        <Link href="/signup" className="font-medium text-fg underline-offset-[3px] hover:underline">
          {t('login.create')}
        </Link>
      </p>
    </form>
  );
}
