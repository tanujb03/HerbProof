// /app/trace/[code] (screen 21).
import { Suspense } from 'react';

import { TracePage } from '@/features/lineage/TracePage';

export default async function Page({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  return (
    <Suspense>
      <TracePage code={decodeURIComponent(code)} />
    </Suspense>
  );
}
