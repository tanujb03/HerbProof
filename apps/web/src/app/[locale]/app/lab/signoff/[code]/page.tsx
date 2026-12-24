// /app/lab/signoff/[code] (screen 18).
import { SignoffReviewPage } from '@/features/lab/SignoffPages';

export default async function Page({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  return <SignoffReviewPage code={code} />;
}
