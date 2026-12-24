// /app/transfers/[id] (screen 14): a transfer code or id.
import { TransferPage } from '@/features/transfers/TransferPage';

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <TransferPage id={id} />;
}
