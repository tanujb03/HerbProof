'use client';

// Sidebar (screen 00 §2): olive band (dark-theme tokens inside so muted text and hovers read on it),
// org switcher, role-filtered nav groups with mono labels, My Work count pill, a 3 px lime bar on the
// active item, sandbox chip and the collapse toggle. Static during route changes (MI-18).
import { PanelLeft } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { Link, usePathname } from '@/lib/i18n/navigation';
import { cn } from '@/lib/utils';

import { GROUP_ORDER, activeNavKey, visibleNav, type NavItem } from './nav';
import { OrgSwitcher, type OrgOption } from './OrgSwitcher';

import type { Role } from '@herbproof/shared';

export interface SidebarProps {
  roles: readonly Role[];
  current: OrgOption;
  orgs: readonly OrgOption[];
  onSwitchOrg: (orgId: string) => void;
  myWorkCount: number;
  collapsed: boolean;
  onToggleCollapsed?: () => void;
  onNavigate?: () => void;
}

export function SidebarContent({
  roles,
  current,
  orgs,
  onSwitchOrg,
  myWorkCount,
  collapsed,
  onToggleCollapsed,
  onNavigate,
}: SidebarProps) {
  const t = useTranslations('shell');
  const pathname = usePathname();
  const active = activeNavKey(pathname);
  const items = visibleNav(roles);

  const renderItem = (item: NavItem) => {
    const isActive = item.key === active;
    const label = t(`nav.items.${item.key}`);
    const Icon = item.icon;
    const link = (
      <Link
        href={item.href}
        aria-current={isActive ? 'page' : undefined}
        onClick={onNavigate}
        className={cn(
          'relative flex h-[36px] items-center gap-[10px] rounded-md px-[12px] text-text-sm font-medium transition-colors duration-[var(--dur-1)]',
          isActive ? 'bg-fg/10 text-fg' : 'text-fg/78 hover:bg-fg/[0.06] hover:text-fg',
          collapsed && 'justify-center px-0',
        )}
      >
        {isActive && (
          <span
            aria-hidden
            className="absolute inset-y-[6px] left-0 w-[3px] rounded-pill bg-lime"
          />
        )}
        <Icon aria-hidden className="size-[18px] shrink-0" />
        {!collapsed && <span className="min-w-0 flex-1 truncate">{label}</span>}
        {item.key === 'mywork' && myWorkCount > 0 && (
          <span
            className={cn(
              'tnum grid h-[18px] min-w-[18px] place-items-center rounded-pill bg-lime px-[5px] font-mono text-[11px] text-ink',
              collapsed && 'absolute right-[6px] top-[2px]',
            )}
          >
            {myWorkCount > 99 ? '99+' : String(myWorkCount)}
          </span>
        )}
      </Link>
    );
    return (
      <li key={item.key}>
        {collapsed ? (
          <Tooltip>
            <TooltipTrigger asChild>{link}</TooltipTrigger>
            <TooltipContent side="right">{label}</TooltipContent>
          </Tooltip>
        ) : (
          link
        )}
      </li>
    );
  };

  return (
    <div data-theme="dark" className="flex h-full flex-col bg-transparent px-[8px] text-fg">
      <OrgSwitcher current={current} options={orgs} collapsed={collapsed} onSwitch={onSwitchOrg} />
      <nav aria-label={t('nav.label')} className="mt-[4px] min-h-0 flex-1 overflow-y-auto">
        {GROUP_ORDER.filter((g) => g !== 'bottom').map((group) => {
          const groupItems = items.filter((i) => i.group === group);
          if (groupItems.length === 0) return null;
          return (
            <div key={group} className={cn(group !== 'top' && 'mt-[24px]')}>
              {group !== 'top' && !collapsed && (
                <p className="mb-[6px] px-[12px] font-mono text-[11px] uppercase tracking-[0.08em] text-fg-muted">
                  {t(`nav.groups.${group}`)}
                </p>
              )}
              <ul className="flex flex-col gap-[2px]">{groupItems.map(renderItem)}</ul>
            </div>
          );
        })}
      </nav>
      <div className="flex flex-col gap-[8px] border-t border-fg/10 py-[8px]">
        <ul className="flex flex-col gap-[2px]">
          {items.filter((i) => i.group === 'bottom').map(renderItem)}
        </ul>
        {current.isSandbox && !collapsed && (
          <span className="synthetic-stripes mx-[4px] rounded-xs px-[8px] py-[4px] text-center font-mono text-[11px] text-fg-muted">
            {t('sandbox.chip')}
          </span>
        )}
        {onToggleCollapsed && (
          <button
            type="button"
            onClick={onToggleCollapsed}
            aria-label={collapsed ? t('nav.expand') : t('nav.collapse')}
            aria-expanded={!collapsed}
            className={cn(
              'flex h-[32px] items-center rounded-md px-[12px] text-fg-muted hover:bg-fg/[0.06] hover:text-fg',
              collapsed && 'justify-center px-0',
            )}
          >
            <PanelLeft aria-hidden className="size-[18px]" />
          </button>
        )}
      </div>
    </div>
  );
}

export function Sidebar(props: SidebarProps) {
  return (
    <aside
      className={cn(
        'sticky top-0 hidden h-dvh shrink-0 bg-sidebar-bg md:block',
        props.collapsed ? 'w-[var(--layout-sidebar-collapsed)]' : 'w-[var(--layout-sidebar)]',
      )}
    >
      <SidebarContent {...props} />
    </aside>
  );
}
