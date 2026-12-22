'use client';

// /reset?token= (screen 03): new password (meter) + confirm. Better Auth redirects here with
// ?token=… or ?error=INVALID_TOKEN.
import { zodResolver } from '@hookform/resolvers/zod';
import { useSearchParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';

import {
  AuthHeading,
  AuthSubmit,
  FormBanner,
  PasswordInput,
  PasswordMeter,
  useBannerFocus,
} from '@/components/auth/AuthParts';
import { FormField } from '@/components/domain/FormField';
import { DrawTick } from '@/components/motion/DrawTick';
import { authClient, authErrorKey } from '@/lib/auth/client';
import { Link } from '@/lib/i18n/navigation';
import { ResetForm as ResetSchema } from '@herbproof/shared';

import { useFieldError } from './useFieldError';

export function ResetForm() {
  const t = useTranslations('auth');
  const fieldError = useFieldError();
  const params = useSearchParams();
  const token = params.get('token');
  const [done, setDone] = useState(false);
  const [invalid, setInvalid] = useState(!token || params.get('error') !== null);
  const [banner, setBanner] = useState<string | null>(null);
  const bannerRef = useBannerFocus(banner);
  const form = useForm({
    resolver: zodResolver(ResetSchema),
    defaultValues: { password: '', confirm: '' },
    mode: 'onTouched',
  });
  const { errors, isSubmitting } = form.formState;
  const password = useWatch({ control: form.control, name: 'password' });

  const onSubmit = form.handleSubmit(async ({ password: newPassword }) => {
    setBanner(null);
    try {
      const res = await authClient.resetPassword({ newPassword, token: token ?? '' });
      if (res.error) {
        if (res.error.status === 400) setInvalid(true);
        else setBanner(t(`errors.${authErrorKey(res.error)}`));
        return;
      }
      setDone(true);
    } catch {
      setBanner(t('errors.unreachable'));
    }
  });

  if (invalid)
    return (
      <div className="flex flex-col gap-[16px]">
        <AuthHeading title={t('reset.title')} />
        <FormBanner>{t('reset.invalid')}</FormBanner>
        <Link href="/forgot" className="text-text-sm font-medium text-fg hover:underline">
          {t('reset.requestNew')}
        </Link>
      </div>
    );

  if (done)
    return (
      <div className="flex flex-col gap-[16px]" role="status">
        <span className="grid size-[40px] place-items-center rounded-pill border border-ok-border bg-ok-bg">
          <DrawTick className="size-[18px]" />
        </span>
        <p className="text-text-md text-fg">{t('reset.done')}</p>
        <Link href="/login" className="text-text-sm font-medium text-fg hover:underline">
          {t('login.submit')}
        </Link>
      </div>
    );

  return (
    <form onSubmit={(e) => void onSubmit(e)} noValidate className="flex flex-col gap-[16px]">
      <AuthHeading title={t('reset.title')} />
      {banner && <FormBanner ref={bannerRef}>{banner}</FormBanner>}
      <FormField
        label={t('fields.newPassword')}
        labelStyle="mono"
        error={fieldError(errors.password)}
      >
        {(a11y) => (
          <>
            <PasswordInput autoComplete="new-password" {...a11y} {...form.register('password')} />
            <PasswordMeter password={password} />
          </>
        )}
      </FormField>
      <FormField label={t('fields.confirm')} labelStyle="mono" error={fieldError(errors.confirm)}>
        {(a11y) => (
          <PasswordInput autoComplete="new-password" {...a11y} {...form.register('confirm')} />
        )}
      </FormField>
      <AuthSubmit pending={isSubmitting}>{t('reset.submit')}</AuthSubmit>
    </form>
  );
}
