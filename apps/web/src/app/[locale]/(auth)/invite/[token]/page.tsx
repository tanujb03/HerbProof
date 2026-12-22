import { InviteAccept } from '@/features/auth/InviteAccept';

export default async function Page({ params }: PageProps<'/[locale]/invite/[token]'>) {
  const { token } = await params;
  return <InviteAccept token={token} />;
}
