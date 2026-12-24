'use client';

// The passport's only client JS (P73): copy this page's URL.
import { Link2 } from 'lucide-react';
import { useState } from 'react';

import { Button } from '@/components/ui/button';

export function CopyLink({ label, done }: { label: string; done: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <Button
      variant="secondary"
      icon={<Link2 aria-hidden />}
      onClick={() => {
        void navigator.clipboard.writeText(window.location.href).then(() => {
          setCopied(true);
        });
      }}
    >
      <span aria-live="polite">{copied ? done : label}</span>
    </Button>
  );
}
