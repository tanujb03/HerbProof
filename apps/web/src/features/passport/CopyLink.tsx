'use client';

// The passport's only client JS (P73): copy this page's URL. A plain button styled like the "What is
// HerbProof?" link beside it, not the shared Button: that one brings tailwind-merge, Radix Slot and
// motion helpers into a public page that needs none of them (10a, Lighthouse ≥ 90).
import { Link2 } from 'lucide-react';
import { useState } from 'react';

export function CopyLink({ label, done }: { label: string; done: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      onClick={() => {
        void navigator.clipboard.writeText(window.location.href).then(() => {
          setCopied(true);
        });
      }}
      className="inline-flex h-[36px] items-center gap-[8px] rounded-md border border-border bg-bg-card px-[14px] text-[14px] font-medium text-fg hover:bg-bg-subtle"
    >
      <Link2 aria-hidden className="size-[16px]" />
      <span aria-live="polite">{copied ? done : label}</span>
    </button>
  );
}
