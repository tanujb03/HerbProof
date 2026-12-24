// /app/transfers (screen 13).
import { Suspense } from 'react';

import { TransfersListPage } from '@/features/transfers/TransfersListPage';

export default function Page() {
  return (
    <Suspense>
      <TransfersListPage />
    </Suspense>
  );
}
