// Public 404 (screen 31). The physics tray replaces this in P92.
// Server-rendered, no client component: Next ships a segment's not-found boundary with every page
// under it, so a client 404 here put next-intl's message formatter, tailwind-merge and the Button's
// client code into every public first load (10a, passport Lighthouse). Same look as NotFoundState
// variant "public".
import { getLocale, getTranslations } from 'next-intl/server';

import { EmptyState } from '@/components/states/EmptyState';
import { Button } from '@/components/ui/button';
import { getPathname } from '@/lib/i18n/navigation';

export default async function PublicNotFound() {
  const t = await getTranslations('states.notFound');
  const locale = await getLocale();
  return (
    <main className="grid min-h-dvh place-items-center bg-bg-canvas p-[24px]">
      <EmptyState
        sketch="empty-root"
        title={t('title')}
        body={t('body')}
        action={
          <Button asChild variant="primary" arrow>
            <a href={getPathname({ href: '/', locale })}>{t('site')}</a>
          </Button>
        }
      />
    </main>
  );
}
