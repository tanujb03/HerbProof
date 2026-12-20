'use client';

// 403 (screen 31): the record belongs to another organisation, or the role can't open it.
import { useTranslations } from 'next-intl';

import { Button } from '@/components/ui/button';
import { Link } from '@/lib/i18n/navigation';

import { EmptyState } from './EmptyState';

export function ForbiddenState() {
  const t = useTranslations('states.forbidden');
  return (
    <EmptyState
      sketch="empty-leaf"
      title={t('title')}
      body={t('body')}
      action={
        <Button asChild variant="primary">
          <Link href="/app">{t('action')}</Link>
        </Button>
      }
    />
  );
}
