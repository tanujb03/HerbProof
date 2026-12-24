// /app/lots/[code] (screen 09).
import { Suspense } from 'react';

import { LotDetailPage } from '@/features/lots/LotDetailPage';

export default async function Page({ params }: PageProps<'/[locale]/app/lots/[code]'>) {
  const { code } = await params;
  return (
    <Suspense>
      <LotDetailPage code={code} />
    </Suspense>
  );
}
