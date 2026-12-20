'use client';

// Dev-only gallery of the six app states (screen 31).
import { ColdStart } from '@/components/states/ColdStart';
import { EmptyState } from '@/components/states/EmptyState';
import { ErrorState } from '@/components/states/ErrorState';
import { ForbiddenState } from '@/components/states/ForbiddenState';
import { NotFoundState } from '@/components/states/NotFoundState';
import { CardSkeleton } from '@/components/states/Skeletons';
import { Button } from '@/components/ui/button';

export function StatesGallery({ theme }: { theme: 'light' | 'dark' }) {
  return (
    <div className="grid gap-[16px]" data-gallery={`states-${theme}`}>
      <p className="k">System states</p>
      <div className="rounded-md border border-border">
        <EmptyState
          sketch="empty-leaf"
          title="No lots yet. Record your first harvest."
          action={<Button variant="primary">New lot</Button>}
        />
      </div>
      <CardSkeleton />
      <div className="rounded-md border border-border">
        <ErrorState code="E_CONFLICT_VERSION" onRetry={() => undefined} />
      </div>
      <div className="rounded-md border border-border">
        <ForbiddenState />
      </div>
      <ColdStart />
      <ColdStart variant="banner" />
      <div className="rounded-md border border-border">
        <NotFoundState />
      </div>
    </div>
  );
}
