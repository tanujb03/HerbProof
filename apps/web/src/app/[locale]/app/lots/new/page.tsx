// /app/lots/new (screen 08).
import { Suspense } from 'react';

import { LotNewPage } from '@/features/lots/LotDraftPages';

export default function Page() {
  return (
    <Suspense>
      <LotNewPage />
    </Suspense>
  );
}
