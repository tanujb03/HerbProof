import { Suspense } from 'react';

import { SignupForm } from '@/features/auth/SignupForm';

export default function Page() {
  return (
    <Suspense>
      <SignupForm />
    </Suspense>
  );
}
