'use client';

// The /app shell (screen 00, 00b, P55): olive sidebar · top bar · sandbox ribbon · <main> · the
// Copilot bar slot · tour host · ⌘K palette · shortcuts · mobile drawer + bottom nav. The sidebar and
// top bar stay static across route changes. Signed-out visitors get a sign-in state.
import { useTranslations } from 'next-intl';
import { useEffect } from 'react';

import { ColdStart } from '@/components/states/ColdStart';
import { EmptyState } from '@/components/states/EmptyState';
import { OfflineBanner } from '@/components/states/OfflineBanner';
import { SkeletonBlock } from '@/components/states/Skeletons';
import { useWaking } from '@/components/states/waking';
import { Button } from '@/components/ui/button';
import { Sheet, SheetContent, SheetTitle } from '@/components/ui/sheet';
import { useMyWork } from '@/features/notifications/hooks';
import { Link, usePathname, useRouter } from '@/lib/i18n/navigation';
import { cn } from '@/lib/utils';

import { AccountMenu } from './AccountMenu';
import { BreadcrumbsProvider } from './breadcrumbs';
import { CommandPalette } from './CommandPalette';
import { COPILOT_INPUT_ID, CopilotDockSlot } from './CopilotDockSlot';
import { BottomNav } from './MobileNav';
import { SandboxRibbon } from './SandboxRibbon';
import { ShellStateProvider, useShell } from './shellState';
import { ShortcutsDialog } from './ShortcutsDialog';
import { Sidebar, SidebarContent } from './Sidebar';
import { Topbar } from './Topbar';
import { TourHost } from './tour';
import { useActiveMembership } from './useActiveMembership';
import { useShortcuts } from './useShortcuts';

import type { Role } from '@herbproof/shared';
import type { ReactNode } from 'react';

export function AppShell({ children }: { children: ReactNode }) {
  return (
    <ShellStateProvider>
      <BreadcrumbsProvider>
        <ShellInner>{children}</ShellInner>
      </BreadcrumbsProvider>
    </ShellStateProvider>
  );
}

const ROLE_ORDER: Role[] = [
  'QA_MANAGER',
  'PROCESSOR',
  'COLLECTOR',
  'LAB_SIGNATORY',
  'LAB_TECH',
  'ORG_ADMIN',
];

function ShellInner({ children }: { children: ReactNode }) {
  const t = useTranslations('shell');
  const { me, memberships, membership, ready, switchOrg } = useActiveMembership();
  const shell = useShell();
  const router = useRouter();
  const mywork = useMyWork();
  const { waking } = useWaking();
  const pathname = usePathname();
  // Onboarding (screen 05) is a full-page column with no sidebar; it still needs the auth gate.
  const bare = pathname === '/app/onboarding';
  const noOrg = me.data !== undefined && memberships.length === 0;
  useEffect(() => {
    // A signed-in user with no workspace yet starts at onboarding (step 1 creates the org).
    if (noOrg && !bare) router.replace('/app/onboarding');
  }, [noOrg, bare, router]);

  useShortcuts({
    palette: () => {
      shell.setPaletteOpen(true);
    },
    copilot: () => document.getElementById(COPILOT_INPUT_ID)?.focus(),
    go: (where) => {
      router.push(where === 'lots' ? '/app/lots' : where === 'trace' ? '/app/trace' : '/app');
    },
    help: () => {
      shell.setShortcutsOpen(true);
    },
    sidebar: shell.toggleCollapsed,
  });

  if (me.error?.code === 'E_UNAUTHENTICATED') return <SignedOut />;
  if (!me.data && (waking || me.error?.code === 'E_NETWORK'))
    return (
      <main className="grid min-h-dvh place-items-center bg-bg-canvas p-[24px]">
        <ColdStart />
      </main>
    );
  if (me.error && !me.data)
    return <ShellError code={me.error.code} onRetry={() => void me.refetch()} />;
  if (bare) return me.data ? <>{children}</> : <ShellSkeleton />;
  if (!me.data || !membership || !ready) return <ShellSkeleton />;

  const roles = membership.roles;
  const mainRole = ROLE_ORDER.find((r) => roles.includes(r)) ?? roles[0];
  const orgs = memberships.map((m) => ({
    orgId: m.orgId,
    orgName: m.orgName,
    kinds: m.kinds,
    isSandbox: m.isSandbox,
  }));
  const current = orgs.find((o) => o.orgId === membership.orgId) ?? orgs[0];
  if (!current) return <ShellSkeleton />;
  const myWorkCount = (mywork.data?.sections ?? []).reduce((a, s) => a + s.count, 0);
  const sidebarProps = { roles, current, orgs, onSwitchOrg: switchOrg, myWorkCount };

  return (
    <TourHost enabled={membership.isSandbox} tourStep={me.data.user.tourStep}>
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-[12px] focus:top-[12px] focus:z-[60] focus:rounded-sm focus:bg-bg-card focus:px-[12px] focus:py-[8px]"
      >
        {t('skipToContent')}
      </a>
      <div className="flex min-h-dvh bg-bg-canvas">
        <Sidebar
          {...sidebarProps}
          collapsed={shell.collapsed}
          onToggleCollapsed={shell.toggleCollapsed}
        />
        <div className="flex min-w-0 flex-1 flex-col">
          <Topbar
            onOpenPalette={() => {
              shell.setPaletteOpen(true);
            }}
            onOpenDrawer={() => {
              shell.setDrawerOpen(true);
            }}
            account={
              <AccountMenu
                name={me.data.user.name}
                email={me.data.user.email}
                isSandbox={membership.isSandbox}
              />
            }
          />
          {waking && <ColdStart variant="banner" />}
          <OfflineBanner />
          {membership.isSandbox && mainRole && (
            <SandboxRibbon role={t(`role.${mainRole}`)} org={membership.orgName} />
          )}
          <main
            id="main"
            tabIndex={-1}
            className="mx-auto w-full max-w-[var(--layout-content-max)] flex-1 px-[16px] pb-[148px] pt-[24px] focus:outline-none md:px-[24px] md:pb-[112px]"
          >
            {children}
          </main>
        </div>
      </div>
      <CopilotDockSlot sidebarCollapsed={shell.collapsed} />
      <BottomNav
        onCopilot={() => document.getElementById(COPILOT_INPUT_ID)?.focus()}
        onMore={() => {
          shell.setDrawerOpen(true);
        }}
      />
      <Sheet open={shell.drawerOpen} onOpenChange={shell.setDrawerOpen}>
        <SheetContent
          side="left"
          showCloseButton={false}
          className={cn('w-[var(--layout-sidebar)] max-w-[85vw] border-0 bg-sidebar-bg p-0')}
        >
          <SheetTitle className="sr-only">{t('nav.label')}</SheetTitle>
          <SidebarContent
            {...sidebarProps}
            collapsed={false}
            onNavigate={() => {
              shell.setDrawerOpen(false);
            }}
          />
        </SheetContent>
      </Sheet>
      <CommandPalette open={shell.paletteOpen} onOpenChange={shell.setPaletteOpen} roles={roles} />
      <ShortcutsDialog open={shell.shortcutsOpen} onOpenChange={shell.setShortcutsOpen} />
    </TourHost>
  );
}

function SignedOut() {
  const t = useTranslations('shell.auth');
  const tLogin = useTranslations('auth.login');
  const pathname = usePathname();
  return (
    <main className="grid min-h-dvh place-items-center bg-bg-canvas p-[24px]">
      <EmptyState
        sketch="empty-leaf"
        title={t('title')}
        body={t('body')}
        action={
          <div className="flex flex-wrap justify-center gap-[8px]">
            <Button asChild variant="primary" arrow>
              <Link href={{ pathname: '/login', query: { next: pathname } }}>
                {tLogin('submit')}
              </Link>
            </Button>
            <Button asChild variant="secondary">
              <Link href="/sandbox">{t('sandbox')}</Link>
            </Button>
            <Button asChild variant="secondary">
              <Link href="/">{t('home')}</Link>
            </Button>
          </div>
        }
      />
    </main>
  );
}

/** The profile couldn't load (not a sign-in problem): say so, show the code, offer a retry. P56 adds
 *  the cold-start variant for a sleeping API. */
function ShellError({ code, onRetry }: { code: string; onRetry: () => void }) {
  const t = useTranslations('states.error');
  return (
    <main className="grid min-h-dvh place-items-center bg-bg-canvas p-[24px]">
      <EmptyState
        sketch="empty-root"
        title={t('title')}
        body={
          <>
            {t('body')} <span className="font-mono">{code}</span>
          </>
        }
        action={
          <Button variant="primary" onClick={onRetry}>
            {t('retry')}
          </Button>
        }
      />
    </main>
  );
}

/** Same frame as the shell (sidebar band, 56 px top bar), so nothing jumps when data arrives. */
function ShellSkeleton() {
  return (
    <div role="status" aria-busy className="flex min-h-dvh bg-bg-canvas">
      <div className="hidden w-[var(--layout-sidebar)] shrink-0 bg-sidebar-bg md:block" />
      <div className="flex flex-1 flex-col">
        <div className="h-[var(--layout-topbar)] border-b border-divider" />
        <div className="mx-auto w-full max-w-[var(--layout-content-max)] p-[24px]">
          <SkeletonBlock className="mb-[8px] h-[10px] w-[80px]" />
          <SkeletonBlock className="mb-[24px] h-[22px] w-[280px]" />
          <SkeletonBlock className="h-[96px] w-full rounded-md" />
        </div>
      </div>
    </div>
  );
}
