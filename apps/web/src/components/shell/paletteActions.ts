// Command palette "Actions" (P55): commands the active roles may run, each opening its screen. Labels
// come from the API's own command descriptions (the shared manifest, en/hi/mr).
import { MANIFEST, type Role } from '@herbproof/shared';

const SCREEN: Record<string, string> = {
  'lot.createDraft': '/app/lots/new',
  'operation.merge': '/app/operations/new?type=merge',
  'operation.split': '/app/operations/new?type=split',
  'operation.process': '/app/operations/new?type=process',
  'transfer.dispatch': '/app/transfers?dispatch=1',
  'sample.create': '/app/samples?take=1',
  'testOrder.request': '/app/samples',
  'investigation.raise': '/app/trace',
  'material.create': '/app/catalog/materials?new=1',
  'spec.create': '/app/catalog/specs?new=1',
  'site.create': '/app/sites?new=1',
  'member.invite': '/app/settings/members?invite=1',
  'partner.request': '/app/settings/partners?request=1',
};

export interface PaletteAction {
  name: string;
  label: string;
  href: string;
}

export function paletteActions(
  roles: readonly Role[],
  locale: 'en' | 'hi' | 'mr',
): PaletteAction[] {
  return MANIFEST.commands
    .filter(
      (c) =>
        c.name in SCREEN && (c.roles === 'ANY_MEMBER' || c.roles.some((r) => roles.includes(r))),
    )
    .map((c) => ({ name: c.name, label: c.describe[locale], href: SCREEN[c.name] ?? '/app' }));
}
