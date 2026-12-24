// /app/settings → Profile (everyone has it; admins switch tabs from there).
import { redirect } from 'next/navigation';

export default async function Page({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  redirect(`/${locale}/app/settings/profile`);
}
