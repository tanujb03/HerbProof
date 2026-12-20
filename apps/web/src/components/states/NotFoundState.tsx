'use client';

// 404 (screen 31): "This specimen wandered off." In the app: My Work + Back; on public pages: Back to
// the site. The public physics tray replaces the public variant in P92.
import { useTranslations } from 'next-intl';

import { Button } from '@/components/ui/button';
import { Link } from '@/lib/i18n/navigation';

import { EmptyState } from './EmptyState';

export function NotFoundState({ variant = 'app' }: { variant?: 'app' | 'public' }) {
  const t = useTranslations('states.notFound');
  return (
    <EmptyState
      sketch="empty-root"
      title={t('title')}
      body={t('body')}
      action={
        variant === 'app' ? (
          <div className="flex flex-wrap justify-center gap-[8px]">
            <Button asChild variant="primary">
              <Link href="/app">{t('home')}</Link>
            </Button>
            <Button
              variant="secondary"
              onClick={() => {
                window.history.back();
              }}
            >
              {t('back')}
            </Button>
          </div>
        ) : (
          <Button asChild variant="primary" arrow>
            <Link href="/">{t('site')}</Link>
          </Button>
        )
      }
    />
  );
}
