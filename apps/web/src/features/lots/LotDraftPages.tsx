'use client';

// Routes for screen 08: /app/lots/new (?draft=<id> → the edit URL) and /app/lots/[code]/edit, where
// [code] is the draft's id (drafts get their code on submit) or a code. A lot that is no longer a
// DRAFT goes to its detail page.
import { useSearchParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useEffect } from 'react';

import { useBreadcrumbs } from '@/components/shell/breadcrumbs';
import { QueryBoundary } from '@/components/states/QueryBoundary';
import { CardSkeleton } from '@/components/states/Skeletons';
import { useApiQuery } from '@/lib/api/hooks';
import { useRouter } from '@/lib/i18n/navigation';
import { todayInIndia } from '@herbproof/shared';

import { emptyDraft, fromLot } from './draft';
import { LotForm } from './LotForm';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function LotNewPage() {
  const params = useSearchParams();
  const router = useRouter();
  const draft = params.get('draft');
  useEffect(() => {
    if (draft && UUID.test(draft)) router.replace(`/app/lots/${draft}/edit`);
  }, [draft, router]);
  if (draft && UUID.test(draft)) return <CardSkeleton lines={6} />;
  return (
    <LotForm initialValues={emptyDraft(todayInIndia())} initialLot={null} initialMaterial={null} />
  );
}

export function LotEditPage({ code }: { code: string }) {
  const router = useRouter();
  const ref = decodeURIComponent(code);
  const q = useApiQuery('lot.get', UUID.test(ref) ? { lotId: ref } : { code: ref });
  const lot = q.data;
  const notDraft = lot !== undefined && (lot.view !== 'OWN' || lot.status !== 'DRAFT');
  // A draft has no code yet: the breadcrumb says "Draft", never the id in the URL.
  const tLots = useTranslations('lots.list');
  const tStatus = useTranslations('status.lot');
  useBreadcrumbs([{ label: tLots('title'), href: '/app/lots' }, { label: tStatus('DRAFT') }]);
  useEffect(() => {
    if (lot && notDraft) router.replace(`/app/lots/${encodeURIComponent(lot.code ?? lot.id)}`);
  }, [lot, notDraft, router]);

  return (
    <QueryBoundary query={q} skeleton={<CardSkeleton lines={6} />}>
      {lot?.view === 'OWN' && lot.status === 'DRAFT' ? (
        <LotForm
          key={lot.id}
          initialValues={fromLot(lot)}
          initialLot={{ id: lot.id, rowVersion: lot.rowVersion, dto: lot }}
          initialMaterial={lot.material}
        />
      ) : (
        <CardSkeleton lines={6} />
      )}
    </QueryBoundary>
  );
}
