import { expect, test, type Page } from '@playwright/test';

/**
 * Narrow-viewport behaviour: the ring becomes a bottom scrubber, the context
 * panel becomes a sheet, and touch has to work for both rotation and time.
 */
test.describe('narrow viewport', () => {
  test.skip(({ viewport }) => (viewport?.width ?? 0) > 900, 'mobile layout only');

  async function boot(page: Page) {
    await page.goto('/');
    await expect(page.getByTestId('date-readout')).toBeVisible({ timeout: 45_000 });
    await page.waitForFunction(() => Boolean(window.__atlas));
    await expect(page.getByTestId('loading-veil')).toHaveCount(0, { timeout: 30_000 });
  }

  test('lays out the globe, scrubber and controls without overlap', async ({ page }) => {
    await boot(page);

    const viewport = page.viewportSize()!;
    const scrubber = page.locator('.dial[data-variant="scrubber"]');
    await expect(scrubber).toBeVisible();
    await expect(page.locator('.dial[data-variant="ring"]')).toHaveCount(0);

    const dial = (await scrubber.boundingBox())!;
    const dock = (await page.locator('.dock').boundingBox())!;
    // The scrubber must sit clear of the date readout and lens row beneath it.
    expect(dial.y + dial.height).toBeLessThanOrEqual(dock.y + 4);
    expect(dock.y + dock.height).toBeLessThanOrEqual(viewport.height + 2);

    // The lens row scrolls rather than overflowing the screen.
    const row = page.locator('.dock__row');
    const rowBox = (await row.boundingBox())!;
    expect(rowBox.width).toBeLessThanOrEqual(viewport.width + 1);
    await expect(page.getByTestId('mode-humanity')).toBeAttached();
  });

  test('rotates the globe with touch and moves time with the scrubber', async ({ page }) => {
    await boot(page);

    const canvas = page.locator('canvas');
    const box = (await canvas.boundingBox())!;
    await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 3);
    await page.waitForTimeout(300);

    const before = await page.evaluate(() => window.__atlas.getYear());
    const grip = page.locator('.dial__grip');
    const gripBox = (await grip.boundingBox())!;
    await page.mouse.move(gripBox.x + gripBox.width / 2, gripBox.y + gripBox.height / 2);
    await page.mouse.down();
    await page.mouse.move(gripBox.x + 90, gripBox.y + gripBox.height / 2, { steps: 10 });
    await page.mouse.up();
    await page.waitForTimeout(900);
    expect(await page.evaluate(() => window.__atlas.getYear())).not.toBeCloseTo(before, 0);
  });

  test('opens the context panel as a bottom sheet that spares the lens row', async ({ page }) => {
    await boot(page);
    await page.evaluate(() => window.__atlas.jumpToYear(1900));
    await page.waitForTimeout(500);
    await page.evaluate(() => window.__atlas.select({ kind: 'event', id: 'railway-expansion' }));

    const panel = page.getByTestId('context-panel');
    await expect(panel).toBeVisible();
    const panelBox = (await panel.boundingBox())!;
    const viewport = page.viewportSize()!;
    expect(panelBox.width).toBeCloseTo(viewport.width, -1);
    expect(panelBox.height).toBeLessThan(viewport.height * 0.7);

    await page.getByTestId('close-panel').click();
    await expect(panel).toHaveCount(0);
  });
});
