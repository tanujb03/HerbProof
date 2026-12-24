'use client';

// /forgot (screen 03): always the same success state, whether or not the account exists (no leak).
// Free tier, no email service: the page says so plainly and offers the sandbox instead (SDD §17).
import { zodResolver } from '@hookform/resolvers/zod';
import { useLocale, useTranslations } from 'next-intl';
import { useState } from 'react';
import { useForm } from 'react-hook-form';

import { AuthHeading, AuthSubmit, FormBanner, useBannerFocus } from '@/components/auth/AuthParts';
import { FormField } from '@/components/domain/FormField';
import { DrawTick } from '@/components/motion/DrawTick';
import { FocusIn } from '@/components/motion/FocusIn';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { authClient } from '@/lib/auth/client';
import { Link, getPathname } from '@/lib/i18n/navigation';
import { ForgotForm as ForgotSchema } from '@herbproof/shared';

import { useFieldError } from './useFieldError';

export function ForgotForm() {
  const t = useTranslations('auth');
  const fieldError = useFieldError();
  const locale = useLocale();
  const [sent, setSent] = useState(false);
  const [banner, setBanner] = useState<string | null>(null);
  const bannerRef = useBannerFocus(banner);
  const form = useForm({
    resolver: zodResolver(ForgotSchema),
    defaultValues: { email: '' },
    mode: 'onTouched',
  });
  const { errors, isSubmitting } = form.formState;

  const onSubmit = form.handleSubmit(async ({ email }) => {
    setBanner(null);
    try {
      const res = await authClient.requestPasswordReset({
        email,
        redirectTo: `${window.location.origin}${getPathname({ href: '/reset', locale })}`,
      });
      // Only a rate limit or an outage is reported; "no such account" never is.
      if (res.error?.status === 429) {
        setBanner(t('errors.rateLimited'));
        return;
      }
      if (res.error && (res.error.status === 0 || res.error.status >= 500)) {
        setBanner(t('errors.unreachable'));
        return;
      }
      setSent(true);
    } catch {
      setBanner(t('errors.unreachable'));
    }
  });

  if (sent)
    return (
      <div className="flex flex-col gap-[16px]" role="status">
        <span className="grid size-[40px] place-items-center rounded-pill border border-ok-border bg-ok-bg">
          <DrawTick className="size-[18px]" />
        </span>
        <FocusIn as="p" text={t('forgot.sent')} className="text-text-md text-fg" />
        <p className="text-text-sm text-fg-muted">{t('forgot.noEmail')}</p>
        <Button asChild variant="secondary" size="lg" className="w-full">
          <Link href="/sandbox">{t('forgot.sandbox')}</Link>
        </Button>
        <Link href="/login" className="text-text-sm font-medium text-fg hover:underline">
          {t('forgot.back')}
        </Link>
      </div>
    );

  return (
    <form onSubmit={(e) => void onSubmit(e)} noValidate className="flex flex-col gap-[16px]">
      <AuthHeading title={t('forgot.title')} sub={t('forgot.sub')} />
      {banner && <FormBanner ref={bannerRef}>{banner}</FormBanner>}
      <FormField label={t('fields.email')} labelStyle="mono" error={fieldError(errors.email)}>
        {(a11y) => (
          <Input type="email" autoComplete="email" {...a11y} {...form.register('email')} />
        )}
      </FormField>
      <AuthSubmit pending={isSubmitting}>{t('forgot.submit')}</AuthSubmit>
      <p className="text-text-sm text-fg-muted">{t('forgot.noEmail')}</p>
      <Button asChild variant="secondary" size="lg" className="w-full">
        <Link href="/sandbox">{t('forgot.sandbox')}</Link>
      </Button>
      <Link href="/login" className="text-text-sm text-fg-muted hover:text-fg">
        {t('forgot.back')}
      </Link>
    </form>
  );
}
