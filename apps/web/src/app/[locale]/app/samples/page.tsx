// /app/samples (screen 15).
import { Suspense } from 'react';

import { SamplesPage } from '@/features/lab/SamplesPage';

export default function Page() {
  return (
    <Suspense>
      <SamplesPage />
    </Suspense>
  );
}
