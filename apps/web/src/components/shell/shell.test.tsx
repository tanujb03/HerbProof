import { act, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { commandBus } from '@/lib/commandBus';
import { renderIntl } from '@/test/intl';

import { deriveCrumbs } from './breadcrumbs';
import { activeNavKey, visibleNav } from './nav';
import { paletteActions } from './paletteActions';
import { TourHostView, type TourStep } from './tour';

vi.mock('@/lib/i18n/navigation', () => ({
  Link: ({ href, children }: { href: string; children: React.ReactNode }) => (
    <a href={href}>{children}</a>
  ),
  usePathname: () => '/app',
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
}));

describe('nav', () => {
  it('filters by role exactly as screen 00 §2', () => {
    const keys = (roles: Parameters<typeof visibleNav>[0]) => visibleNav(roles).map((i) => i.key);
    expect(keys(['PROCESSOR'])).toEqual([
      'mywork',
      'lots',
      'operations',
      'transfers',
      'samples',
      'sites',
      'copilotLog',
      'notifications',
      'settings',
      'help',
    ]);
    expect(keys(['LAB_TECH'])).toEqual([
      'mywork',
      'labOrders',
      'signoff',
      'copilotLog',
      'notifications',
      'settings',
      'help',
    ]);
    expect(keys(['QA_MANAGER'])).toEqual(
      expect.arrayContaining(['qaReviews', 'trace', 'specs', 'catalog']),
    );
    expect(keys(['ORG_ADMIN'])).toEqual(expect.arrayContaining(['specs', 'catalog', 'audit']));
    expect(keys(['ORG_ADMIN'])).not.toContain('qaReviews');
  });

  it('marks the longest matching section active; /app only on itself', () => {
    expect(activeNavKey('/app')).toBe('mywork');
    expect(activeNavKey('/app/lots/LOT-2026-000123')).toBe('lots');
    expect(activeNavKey('/app/lab/orders/TO-1')).toBe('labOrders');
    expect(activeNavKey('/app/catalog/specs/abc')).toBe('specs');
    expect(activeNavKey('/sandbox')).toBeNull();
  });
});

describe('breadcrumbs', () => {
  const label = (k: string) => `<${k}>`;
  it('derives `Lots / CODE / Lab`-style trails', () => {
    expect(deriveCrumbs('/app', label)).toEqual([{ label: '<shell.nav.items.mywork>' }]);
    expect(deriveCrumbs('/app/lots/LOT-2026-000123', label)).toEqual([
      { label: '<shell.nav.items.lots>', href: '/app/lots' },
      { label: 'LOT-2026-000123' },
    ]);
    expect(deriveCrumbs('/app/lots/new', label)).toEqual([
      { label: '<shell.nav.items.lots>', href: '/app/lots' },
      { label: '<common.new>' },
    ]);
    expect(deriveCrumbs('/app/lab/orders/TO-2026-000041', label)).toEqual([
      { label: '<shell.nav.items.labOrders>', href: '/app/lab/orders' },
      { label: 'TO-2026-000041' },
    ]);
  });

  it('settings tabs use their labels; other plain segments read as titles, codes stay as typed', () => {
    expect(deriveCrumbs('/app/settings/members', label)).toEqual([
      { label: '<shell.nav.items.settings>', href: '/app/settings' },
      { label: '<settings.tabs.members>' },
    ]);
    expect(deriveCrumbs('/app/lots/LOT-2026-000123/lab-results', label).at(-1)).toEqual({
      label: 'Lab results',
    });
    expect(deriveCrumbs('/app/trace/PWD-01A', label).at(-1)).toEqual({ label: 'PWD-01A' });
  });
});

describe('palette actions', () => {
  it('lists only commands the roles may run, labelled in the locale', () => {
    const lab = paletteActions(['LAB_TECH'], 'en').map((a) => a.name);
    expect(lab).not.toContain('operation.merge');
    const proc = paletteActions(['PROCESSOR'], 'hi');
    expect(proc.map((a) => a.name)).toContain('operation.merge');
    expect(proc.find((a) => a.name === 'operation.merge')?.href).toBe(
      '/app/operations/new?type=merge',
    );
    expect(proc.every((a) => a.label.length > 0)).toBe(true);
  });
});

describe('tour host', () => {
  it('keeps Next disabled until the step’s real command succeeds', async () => {
    document.body.innerHTML = '<button data-tour="submit">Submit lot</button>';
    const steps: TourStep[] = [
      {
        id: 'one',
        anchor: '[data-tour="submit"]',
        title: 'Record the harvest',
        hint: 'her name goes on the lot',
        waitFor: 'lot.submit',
      },
      {
        id: 'two',
        anchor: '[data-tour="submit"]',
        title: 'Merge three bags',
        hint: '100 + 80 + 120 = 300',
        waitFor: 'operation.merge',
      },
    ];
    const onPersist = vi.fn();
    renderIntl(<TourHostView steps={steps} stepIndex={0} onPersist={onPersist} />, {
      container: document.body.appendChild(document.createElement('div')),
    });
    expect(await screen.findByText('STEP 1 / 2 · FOLLOW THE LOT')).toBeInTheDocument();
    const next = screen.getByRole('button', { name: 'Next' });
    expect(next).toBeDisabled();
    act(() => {
      commandBus.emit({
        name: 'operation.merge',
        receipt: { command: 'operation.merge', auditIds: [], at: 'x' },
      });
    });
    expect(next).toBeDisabled(); // a different command doesn't count
    act(() => {
      commandBus.emit({
        name: 'lot.submit',
        receipt: { command: 'lot.submit', auditIds: [], at: 'x' },
      });
    });
    expect(next).toBeEnabled();
    await userEvent.click(next);
    expect(onPersist).toHaveBeenLastCalledWith(1);
    await userEvent.click(screen.getByRole('button', { name: 'Skip tour' }));
    expect(onPersist).toHaveBeenLastCalledWith(9);
  });
});
