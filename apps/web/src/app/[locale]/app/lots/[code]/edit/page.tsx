// /app/lots/[code]/edit (screen 08; DRAFT only, [code] = the draft id or a code).
import { LotEditPage } from '@/features/lots/LotDraftPages';

export default async function Page({ params }: PageProps<'/[locale]/app/lots/[code]/edit'>) {
  const { code } = await params;
  return <LotEditPage code={code} />;
}
