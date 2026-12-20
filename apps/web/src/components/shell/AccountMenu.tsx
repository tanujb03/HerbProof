'use client';

// Avatar menu (screen 00 §3 + P55 notes): Profile, Theme (Light / Dark / System), Switch role
// (sandbox only → /sandbox), Sign out.
import { useQueryClient } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { useProfileUpdate } from '@/features/profile/hooks';
import { setOrgId } from '@/lib/api/orgStore';
import { Link, useRouter } from '@/lib/i18n/navigation';
import { useTheme, type ThemePreference } from '@/lib/theme/useTheme';

const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w.charAt(0).toUpperCase())
    .join('');

export function AccountMenu({
  name,
  email,
  isSandbox,
}: {
  name: string;
  email: string;
  isSandbox: boolean;
}) {
  const t = useTranslations('shell.account');
  const tt = useTranslations('theme');
  const { preference, setTheme } = useTheme();
  const profile = useProfileUpdate();
  const router = useRouter();
  const qc = useQueryClient();

  const signOut = async () => {
    try {
      await fetch('/api/auth/sign-out', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: '{}',
      });
    } finally {
      setOrgId(null);
      qc.clear();
      router.replace('/');
    }
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label={t('menu')}
        className="grid size-[32px] place-items-center rounded-pill bg-bg-hover text-[12px] font-semibold text-fg pointer-coarse:size-[44px]"
      >
        {initials(name)}
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-[240px]">
        <DropdownMenuLabel>
          <span className="block truncate text-text-sm text-fg">{name}</span>
          <span className="block truncate text-text-xs font-normal text-fg-muted">{email}</span>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild>
          <Link href="/app/settings/profile">{t('profile')}</Link>
        </DropdownMenuItem>
        <DropdownMenuSub>
          <DropdownMenuSubTrigger>{t('theme')}</DropdownMenuSubTrigger>
          <DropdownMenuSubContent>
            <DropdownMenuRadioGroup
              value={preference}
              onValueChange={(v) => {
                const pref = v as ThemePreference;
                setTheme(pref);
                profile.mutate({ theme: pref });
              }}
            >
              {(['light', 'dark', 'system'] as const).map((p) => (
                <DropdownMenuRadioItem key={p} value={p}>
                  {tt(`option.${p}`)}
                </DropdownMenuRadioItem>
              ))}
            </DropdownMenuRadioGroup>
          </DropdownMenuSubContent>
        </DropdownMenuSub>
        {isSandbox && (
          <DropdownMenuItem asChild>
            <Link href="/sandbox">{t('switchRole')}</Link>
          </DropdownMenuItem>
        )}
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={() => void signOut()}>{t('signOut')}</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
