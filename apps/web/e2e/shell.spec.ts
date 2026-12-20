// Shell smoke (P55 acceptance): load /app as a sandbox character, toggle the theme, open ⌘K, ⌘J;
// on a phone: the bottom nav and the drawer.
import { expect, test, type Page } from '@playwright/test';

async function enterSandbox(page: Page, baseURL: string | undefined, roleKey = 'processor') {
  const origin = new URL(baseURL ?? 'http://localhost:3000').origin;
  // The API accepts writes only from the app's own origin (CSRF); this is what the sandbox page sends.
  const res = await page.request.post('/api/cmd/sandbox.switchUser', {
    data: { roleKey },
    headers: { Origin: origin },
  });
  expect(res.ok(), await res.text()).toBe(true);
  const { data } = (await res.json()) as { data: { orgId: string } };
  await page.addInitScript((orgId) => {
    window.localStorage.setItem('hp.org', orgId);
  }, data.orgId);
}

test.describe('app shell', () => {
  test('desktop: nav, theme, ⌘K, ⌘J', async ({ page, baseURL }, info) => {
    test.skip(info.project.name !== 'desktop');
    await enterSandbox(page, baseURL);
    await page.goto('/en/app');

    const nav = page.getByRole('navigation', { name: 'Main navigation' }).first();
    await expect(nav.getByRole('link', { name: /My Work/ })).toHaveAttribute(
      'aria-current',
      'page',
    );
    await expect(nav.getByRole('link', { name: 'Lots' })).toBeVisible();
    await expect(nav.getByRole('link', { name: 'Lab orders' })).toHaveCount(0); // processor: no lab group
    await expect(page.getByRole('note').filter({ hasText: 'SANDBOX' })).toContainText('Processor');

    // Theme: account menu → Theme → Dark, then Light.
    await page.getByRole('button', { name: 'Account menu' }).click();
    await page.getByRole('menuitem', { name: 'Theme' }).click();
    await page.getByRole('menuitemradio', { name: 'Dark' }).click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    await page.getByRole('button', { name: 'Account menu' }).click();
    await page.getByRole('menuitem', { name: 'Theme' }).click();
    await page.getByRole('menuitemradio', { name: 'Light' }).click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');

    // ⌘K / Ctrl+K opens the palette.
    await page.locator('main').click({ position: { x: 900, y: 500 } });
    await page.keyboard.press('ControlOrMeta+k');
    const palette = page.getByRole('dialog', { name: 'Command palette' });
    await expect(palette).toBeVisible();
    await expect(palette.getByText('Navigate')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(palette).toBeHidden();

    // ⌘J / Ctrl+J focuses the Copilot bar.
    await page.keyboard.press('ControlOrMeta+j');
    await expect(page.locator('#copilot-input')).toBeFocused();

    // Keyboard-only: "g l" goes to Lots.
    await page.locator('main').click({ position: { x: 900, y: 500 } });
    await page.keyboard.press('g');
    await page.keyboard.press('l');
    await expect(page).toHaveURL(/\/app\/lots$/);
  });

  test('mobile: bottom nav and drawer', async ({ page, baseURL }, info) => {
    test.skip(info.project.name !== 'mobile');
    await enterSandbox(page, baseURL);
    await page.goto('/en/app');
    const bottom = page.getByRole('navigation', { name: 'Main navigation' }).last();
    await expect(bottom.getByRole('link', { name: 'Lots' })).toBeVisible();
    await page.getByRole('button', { name: 'Open menu' }).click();
    await expect(page.getByRole('dialog').getByRole('link', { name: 'Transfers' })).toBeVisible();
  });
});
