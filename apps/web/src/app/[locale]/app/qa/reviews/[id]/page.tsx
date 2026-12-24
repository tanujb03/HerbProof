// /app/qa/reviews/[id] (screen 20).
import { QaDossierPage } from '@/features/qa/QaDossierPage';

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <QaDossierPage reviewId={decodeURIComponent(id)} />;
}
