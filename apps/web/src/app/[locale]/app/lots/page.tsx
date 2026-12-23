// /app/lots (screen 07).
import { Suspense } from 'react';

import { LotsListPage } from '@/features/lots/LotsListPage';

export default function Page() {
  return (
    <Suspense>
      <LotsListPage />
    </Suspense>
  );
}
