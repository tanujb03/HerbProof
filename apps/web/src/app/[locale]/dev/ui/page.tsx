// /dev/ui (P51): every primitive variant in both themes, for comparison with the Design System's
// Button, Inputs, Tabs, Toasts, Dialog and Command cards. Not available in production.
import { notFound } from 'next/navigation';

import { DomainGallery } from './DomainGallery';
import { StatesGallery } from './StatesGallery';
import { StructureGallery } from './StructureGallery';
import { UiGallery } from './UiGallery';

export default function UiPage() {
  if (process.env.NODE_ENV === 'production') notFound();
  return (
    <main className="mx-auto flex max-w-[1440px] flex-col gap-[24px] p-[24px]">
      <h1 className="text-text-xl font-semibold">Primitives</h1>
      <div className="grid gap-[16px] xl:grid-cols-2">
        <section
          data-theme="light"
          className="rounded-lg border border-border bg-bg-canvas p-[20px] text-fg"
        >
          <UiGallery theme="light" />
          <hr className="my-[24px] border-divider" />
          <DomainGallery theme="light" />
          <hr className="my-[24px] border-divider" />
          <StructureGallery theme="light" />
          <hr className="my-[24px] border-divider" />
          <StatesGallery theme="light" />
        </section>
        <section
          data-theme="dark"
          className="rounded-lg border border-border bg-bg-canvas p-[20px] text-fg"
        >
          <UiGallery theme="dark" />
          <hr className="my-[24px] border-divider" />
          <DomainGallery theme="dark" />
          <hr className="my-[24px] border-divider" />
          <StructureGallery theme="dark" />
          <hr className="my-[24px] border-divider" />
          <StatesGallery theme="dark" />
        </section>
      </div>
    </main>
  );
}
