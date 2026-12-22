import { Suspense } from 'react';

import { ForgotForm } from '@/features/auth/ForgotForm';

export default function Page() {
  return (
    <Suspense>
      <ForgotForm />
    </Suspense>
  );
}
