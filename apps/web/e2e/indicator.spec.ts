// MI-17 / MI-27 sliding indicator at fractional display scaling. A 1 px bar snapped to 0.8 px at
// 125 % before its scaleX applied, so tab underlines rendered ~20 % short. The bar now has a 100 px
// base. Layout boxes (getBoundingClientRect) never showed the bug, so this measures the PAINTED bar:
// a device-scale screenshot of the container, decoded in the page, counting pixels of the bar's own
// colour, against the active item. Device scale factors 1, 1.25 and 1.5. Needs the dev server
// (/dev/ui is not built in production).
import { chromium, expect, test, type Locator, type Page } from '@playwright/test';

const SCALES = [1, 1.25, 1.5] as const;

/** Longest run of bar-coloured pixels along a row (x) or column (y), in CSS px. */
async function paintedLength(page: Page, container: Locator, axis: 'x' | 'y', dpr: number) {
  const bar = container.getByTestId('sliding-indicator');
  const color = await bar.evaluate((el) => getComputedStyle(el).backgroundColor);
  const png = (await container.screenshot({ scale: 'device', animations: 'disabled' })).toString(
    'base64',
  );
  const px = await page.evaluate(
    async ({ png, color, axis }) => {
      const img = new Image();
      img.src = `data:image/png;base64,${png}`;
      await img.decode();
      const c = document.createElement('canvas');
      c.width = img.width;
      c.height = img.height;
      const g = c.getContext('2d');
      if (!g) return 0;
      g.drawImage(img, 0, 0);
      const { data, width, height } = g.getImageData(0, 0, c.width, c.height);
      const [r, gg, b] = (color.match(/\d+(\.\d+)?/g) ?? []).map(Number);
      const isBar = (i: number) =>
        Math.abs((data[i] ?? 0) - (r ?? 0)) < 40 &&
        Math.abs((data[i + 1] ?? 0) - (gg ?? 0)) < 40 &&
        Math.abs((data[i + 2] ?? 0) - (b ?? 0)) < 40;
      let best = 0;
      const [outer, inner] = axis === 'x' ? [height, width] : [width, height];
      for (let o = 0; o < outer; o++) {
        let run = 0;
        for (let n = 0; n < inner; n++) {
          const i = axis === 'x' ? (o * width + n) * 4 : (n * width + o) * 4;
          run = isBar(i) ? run + 1 : 0;
          if (run > best) best = run;
        }
      }
      return best;
    },
    { png, color, axis },
  );
  return px / dpr;
}

for (const deviceScaleFactor of SCALES) {
  test(`the painted bar spans the active tab and palette item at ${String(deviceScaleFactor * 100)} %`, async ({
    baseURL,
  }, info) => {
    test.skip(info.project.name !== 'desktop');
    // Emulated scale alone (deviceScaleFactor) rasterises a 1 px box exactly; the browser's own
    // device scale (what Windows display scaling sets) is what snaps it. So: one browser per scale.
    const browser = await chromium.launch({
      args: [`--force-device-scale-factor=${String(deviceScaleFactor)}`],
    });
    try {
      const context = await browser.newContext({
        baseURL,
        deviceScaleFactor,
        viewport: { width: 1440, height: 900 },
        reducedMotion: 'reduce',
      });
      const page = await context.newPage();
      await page.goto('/en/dev/ui');

      // x axis: tabs. Switch tab so the bar has moved at least once.
      const tablist = page.getByRole('tablist').first();
      await tablist.getByRole('tab', { name: /History/ }).click();
      await expect(tablist.getByTestId('sliding-indicator')).toHaveAttribute('data-ready', 'true');
      const tab = await tablist.locator('[role="tab"][data-state="active"]').boundingBox();
      await expect
        .poll(() => paintedLength(page, tablist, 'x', deviceScaleFactor))
        .toBeGreaterThan((tab?.width ?? 0) - 1.5);
      expect(await paintedLength(page, tablist, 'x', deviceScaleFactor)).toBeLessThan(
        (tab?.width ?? 0) + 1.5,
      );

      // y axis: the inline command list (bar inset 8 px top and bottom).
      const list = page.locator('[cmdk-list]').first();
      await list.locator('[cmdk-item]').nth(1).hover();
      await expect(list.getByTestId('sliding-indicator')).toHaveAttribute('data-ready', 'true');
      const item = await list.locator('[cmdk-item][data-selected="true"]').boundingBox();
      const want = (item?.height ?? 0) - 16;
      await expect
        .poll(() => paintedLength(page, list, 'y', deviceScaleFactor))
        .toBeGreaterThan(want - 1.5);
      expect(await paintedLength(page, list, 'y', deviceScaleFactor)).toBeLessThan(want + 1.5);
    } finally {
      await browser.close();
    }
  });
}
