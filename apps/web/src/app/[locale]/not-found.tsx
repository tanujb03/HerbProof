// Public 404 (screen 31). The physics tray replaces this in P92.
import { NotFoundState } from '@/components/states/NotFoundState';

export default function PublicNotFound() {
  return (
    <main className="grid min-h-dvh place-items-center bg-bg-canvas p-[24px]">
      <NotFoundState variant="public" />
    </main>
  );
}
