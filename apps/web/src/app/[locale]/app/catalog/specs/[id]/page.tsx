// /app/catalog/specs/[id] (screen 23).
import { SpecDetailPage } from '@/features/catalog/SpecDetailPage';

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <SpecDetailPage specId={decodeURIComponent(id)} />;
}
