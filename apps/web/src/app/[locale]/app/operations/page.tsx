// /app/operations (sidebar entry) → the operation form; the type follows the user's roles.
import { type Locale } from '@/lib/i18n/config';
import { redirect } from '@/lib/i18n/navigation';

export default async function Page({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  redirect({ href: '/app/operations/new', locale: locale as Locale });
}
