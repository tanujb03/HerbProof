// /app/lab/orders (screen 16).
import { Suspense } from 'react';

import { LabOrdersPage } from '@/features/lab/LabOrdersPage';

export default function Page() {
  return (
    <Suspense>
      <LabOrdersPage />
    </Suspense>
  );
}
