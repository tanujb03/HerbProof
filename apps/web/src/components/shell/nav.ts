// Sidebar navigation (screen 00 §2): groups, items, icons, and who sees them. Filtering is by the
// active membership's roles; the API still enforces every permission.
import {
  BadgeCheck,
  Bell,
  Boxes,
  FlaskConical,
  Gavel,
  GitMerge,
  Inbox,
  Leaf,
  LifeBuoy,
  MapPin,
  Ruler,
  ScrollText,
  Settings,
  Sparkles,
  TestTube,
  Truck,
  Waypoints,
  type LucideIcon,
} from 'lucide-react';

import type { Role } from '@herbproof/shared';

export type NavKey =
  | 'mywork'
  | 'lots'
  | 'operations'
  | 'transfers'
  | 'samples'
  | 'sites'
  | 'labOrders'
  | 'signoff'
  | 'qaReviews'
  | 'trace'
  | 'specs'
  | 'catalog'
  | 'copilotLog'
  | 'audit'
  | 'notifications'
  | 'settings'
  | 'help';
export type NavGroup = 'top' | 'field' | 'lab' | 'quality' | 'records' | 'bottom';

export interface NavItem {
  key: NavKey;
  group: NavGroup;
  href: string;
  icon: LucideIcon;
  roles: readonly Role[] | 'ALL';
}

const FIELD: Role[] = ['COLLECTOR', 'PROCESSOR', 'QA_MANAGER', 'ORG_ADMIN'];
const LAB: Role[] = ['LAB_TECH', 'LAB_SIGNATORY'];

export const NAV: readonly NavItem[] = [
  { key: 'mywork', group: 'top', href: '/app', icon: Inbox, roles: 'ALL' },
  { key: 'lots', group: 'field', href: '/app/lots', icon: Boxes, roles: FIELD },
  { key: 'operations', group: 'field', href: '/app/operations', icon: GitMerge, roles: FIELD },
  { key: 'transfers', group: 'field', href: '/app/transfers', icon: Truck, roles: FIELD },
  { key: 'samples', group: 'field', href: '/app/samples', icon: TestTube, roles: FIELD },
  { key: 'sites', group: 'field', href: '/app/sites', icon: MapPin, roles: FIELD },
  { key: 'labOrders', group: 'lab', href: '/app/lab/orders', icon: FlaskConical, roles: LAB },
  { key: 'signoff', group: 'lab', href: '/app/lab/signoff', icon: BadgeCheck, roles: LAB },
  {
    key: 'qaReviews',
    group: 'quality',
    href: '/app/qa/reviews',
    icon: Gavel,
    roles: ['QA_MANAGER'],
  },
  { key: 'trace', group: 'quality', href: '/app/trace', icon: Waypoints, roles: ['QA_MANAGER'] },
  {
    key: 'specs',
    group: 'quality',
    href: '/app/catalog/specs',
    icon: Ruler,
    roles: ['QA_MANAGER', 'ORG_ADMIN'],
  },
  {
    key: 'catalog',
    group: 'quality',
    href: '/app/catalog/materials',
    icon: Leaf,
    roles: ['QA_MANAGER', 'ORG_ADMIN'],
  },
  { key: 'copilotLog', group: 'records', href: '/app/copilot', icon: Sparkles, roles: 'ALL' },
  { key: 'audit', group: 'records', href: '/app/audit', icon: ScrollText, roles: ['ORG_ADMIN'] },
  { key: 'notifications', group: 'records', href: '/app/notifications', icon: Bell, roles: 'ALL' },
  { key: 'settings', group: 'bottom', href: '/app/settings', icon: Settings, roles: 'ALL' },
  { key: 'help', group: 'bottom', href: '/app/help', icon: LifeBuoy, roles: 'ALL' },
];

export const GROUP_ORDER: readonly NavGroup[] = [
  'top',
  'field',
  'lab',
  'quality',
  'records',
  'bottom',
];

export function visibleNav(roles: readonly Role[]): NavItem[] {
  return NAV.filter((i) => i.roles === 'ALL' || i.roles.some((r) => roles.includes(r)));
}

/** The nav item a pathname belongs to (longest href prefix wins; `/app` only matches itself). */
export function activeNavKey(pathname: string): NavKey | null {
  const path = pathname.replace(/\/$/, '') || '/';
  let best: NavItem | null = null;
  for (const item of NAV) {
    const hit =
      item.href === '/app'
        ? path === '/app'
        : path === item.href || path.startsWith(`${item.href}/`);
    if (hit && (!best || item.href.length > best.href.length)) best = item;
  }
  return best?.key ?? null;
}
