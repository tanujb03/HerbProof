// /app/operations/new?type=merge|split|process (screens 10–12).
import { Suspense } from 'react';

import { OperationsPage } from '@/features/operations/OperationsPage';

export default function Page() {
  return (
    <Suspense>
      <OperationsPage />
    </Suspense>
  );
}
