// /app/lab/orders/[code] (screen 17).
import { ResultsPage } from '@/features/lab/ResultsPage';

export default async function Page({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  return <ResultsPage code={code} />;
}
