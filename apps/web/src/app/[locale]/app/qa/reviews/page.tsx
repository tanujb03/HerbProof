// /app/qa/reviews (screen 19).
import { Suspense } from 'react';

import { QaReviewsPage } from '@/features/qa/QaReviewsPage';

export default function Page() {
  return (
    <Suspense>
      <QaReviewsPage />
    </Suspense>
  );
}
