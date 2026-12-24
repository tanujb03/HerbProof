// Motion kit (P56b acceptance): with the OS asking for reduced motion, nothing on /app/lots moves
// except ≤ 120 ms fades: no running transform animation (CSS or Web Animations), and no JS-driven
// transform changing between two samples. /dev/motion (dev builds only) lists all 33 entries in both
// themes.
import { expect, test, type Page } from '@playwright/test';

async function enterSandbox(page: Page, baseURL: string | undefined) {
  const origin = new URL(baseURL ?? 'http://localhost:3000').origin;
  const res = await page.request.post('/api/cmd/sandbox.switchUser', {
    data: { roleKey: 'processor' },
    headers: { Origin: origin },
  });
  expect(res.ok(), await res.text()).toBe(true);
  const { data } = (await res.json()) as { data: { orgId: string } };
  await page.addInitScript((orgId) => {
    window.localStorage.setItem('hp.org', orgId);
  }, data.orgId);
}

const MOVES = ['transform', 'translate', 'scale', 'rotate'];

/** Running animations that move something, as "name: props" strings. */
function runningMoves(page: Page) {
  return page.evaluate((moves) => {
    return document
      .getAnimations()
      .filter((a) => a.playState === 'running')
      .map((a) => {
        const kf = (a.effect as KeyframeEffect | null)?.getKeyframes() ?? [];
        const props = [...new Set(kf.flatMap((k) => Object.keys(k)))];
        const name = a instanceof CSSAnimation ? a.animationName : a.constructor.name;
        return {
          name,
          props: props.filter((p) => moves.includes(p)),
          dur: a.effect?.getTiming().duration,
        };
      })
      .filter((a) => a.props.length > 0)
      .map((a) => `${a.name}: ${a.props.join(',')} (${String(a.dur)})`);
  }, MOVES);
}

/** Every element's computed transform, keyed by its index in the DOM. */
function transforms(page: Page) {
  return page.evaluate(() =>
    [...document.querySelectorAll('body *')].map((el) => getComputedStyle(el).transform),
  );
}

test.describe('motion kit', () => {
  test.use({ reducedMotion: 'reduce' });

  test('reduced motion: nothing moves on /app/lots', async ({ page, baseURL }, info) => {
    test.skip(info.project.name !== 'desktop');
    await enterSandbox(page, baseURL);
    await page.goto('/en/app');
    await expect(page.getByRole('navigation', { name: 'Main navigation' }).first()).toBeVisible();

    // Navigate inside /app so the route transition (MI-18) runs too.
    await page
      .getByRole('navigation', { name: 'Main navigation' })
      .first()
      .getByRole('link', { name: 'Lots' })
      .click();
    await expect(page).toHaveURL(/\/app\/lots$/);

    await page.waitForTimeout(50);
    expect(await runningMoves(page)).toEqual([]);
    const a = await transforms(page);
    await page.waitForTimeout(250);
    const b = await transforms(page);
    expect(b.length).toBe(a.length);
    const moved = a.map((t, i) => (t === b[i] ? null : i)).filter((i) => i !== null);
    expect(moved).toEqual([]);
    expect(await runningMoves(page)).toEqual([]);
  });

  test('/dev/motion: 33 entries in both themes', async ({ page }, info) => {
    test.skip(info.project.name !== 'desktop');
    const res = await page.goto('/en/dev/motion');
    test.skip(res?.status() === 404, '/dev/motion is not served by production builds');
    for (const theme of ['light', 'dark']) {
      const col = page.locator(`section[aria-label="${theme} theme"]`);
      await expect(col.locator('[data-mi]')).toHaveCount(33);
      await expect(col.locator('[data-mi="MI-33"]')).toBeVisible();
    }
  });
});

test.describe('motion kit (full motion)', () => {
  test('/dev/motion toggle forces every fallback', async ({ page }, info) => {
    test.skip(info.project.name !== 'desktop');
    const res = await page.goto('/en/dev/motion');
    test.skip(res?.status() === 404, '/dev/motion is not served by production builds');
    const light = page.locator('section[aria-label="light theme"]');
    await page.getByTestId('reduce-toggle').click();
    const glitch = light.locator('[data-mi="MI-11"]');
    await glitch.getByRole('button', { name: 'Replay' }).click();
    await expect(glitch.locator('.glitch-slice')).toHaveCount(0);
    await page.waitForTimeout(50);
    const moving = (await runningMoves(page)).filter(
      // Infinite decorations are stopped by CSS (duration 0); anything left must not move.
      (s) => !s.includes('(0)'),
    );
    expect(moving).toEqual([]);
  });
});
