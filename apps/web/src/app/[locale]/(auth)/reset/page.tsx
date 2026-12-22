import { Suspense } from 'react';

import { ResetForm } from '@/features/auth/ResetForm';

export default function Page() {
  return (
    <Suspense>
      <ResetForm />
    </Suspense>
  );
}
