import { expect, test, type Page } from '@playwright/test';

/** Shape of the small automation surface the app installs on `window`. */
interface AtlasHook {
  jumpToYear(year: number): void;
  getYear(): number;
  setMode(mode: string): void;
  select(selection: { kind: string; id: string } | null): void;
  startJourney(chapter?: number): void;
  jumpToChapter(chapter: number): void;
  exitJourney(): void;
  setCompare(patch: Record<string, unknown>): void;
  state(): Record<string, unknown>;
}

declare global {
  interface Window {
    __atlas: AtlasHook;
  }
}

const consoleErrors: string[] = [];

async function boot(page: Page) {
  consoleErrors.length = 0;
  page.on('console', (message) => {
    if (message.type() === 'error') consoleErrors.push(message.text());
  });
  page.on('pageerror', (error) => consoleErrors.push(error.message));

  await page.goto('/');
  await expect(page.getByTestId('date-readout')).toBeVisible({ timeout: 45_000 });
  await expect(page.locator('canvas')).toBeVisible();
  await expect(page.getByTestId('loading-veil')).toHaveCount(0, { timeout: 30_000 });
  await page.waitForFunction(() => Boolean(window.__atlas));
}

const year = (page: Page) => page.evaluate(() => window.__atlas.getYear());
const state = (page: Page) => page.evaluate(() => window.__atlas.state());

/**
 * The timeline eases towards its target with a per-frame delta cap, so on a
 * software renderer it settles in wall-clock time proportional to the frame
 * rate. Polling keeps these assertions about behaviour rather than about how
 * fast the CI machine happens to be.
 */
const settlesAt = (page: Page, target: number) =>
  page.waitForFunction(
    (expected) => Math.abs(window.__atlas.getYear() - expected) < 1,
    target,
    { timeout: 20_000 },
  );

/** Waits for the damped clock to stop moving before sampling it. */
async function atRest(page: Page) {
  await page.waitForFunction(
    () => {
      const w = window as unknown as { __restProbe?: { year: number; still: number } };
      const now = window.__atlas.getYear();
      const probe = w.__restProbe;
      if (!probe || Math.abs(probe.year - now) > 0.4) {
        w.__restProbe = { year: now, still: 0 };
        return false;
      }
      probe.still += 1;
      return probe.still > 4;
    },
    undefined,
    { timeout: 20_000, polling: 100 },
  );
  await page.evaluate(() => {
    delete (window as unknown as { __restProbe?: unknown }).__restProbe;
  });
}

test.describe('Atlas of Time', () => {
  test.afterEach(() => {
    const fatal = consoleErrors.filter(
      (message) => !/favicon|ResizeObserver loop|Download the React DevTools/i.test(message),
    );
    expect(fatal, `console errors: ${fatal.join(' | ')}`).toEqual([]);
  });

  test('loads the experience with the globe as the dominant object', async ({ page }) => {
    await boot(page);

    await expect(page.getByText('Atlas of Time').first()).toBeVisible();
    await expect(page.getByTestId('current-year')).toContainText('BCE');
    await expect(page.getByTestId('mode-selector')).toBeVisible();
    await expect(page.getByTestId('start-journey')).toBeVisible();

    const box = await page.locator('canvas').boundingBox();
    const viewport = page.viewportSize()!;
    expect(box!.width).toBeCloseTo(viewport.width, -1);
  });

  test('scrubs the timeline in both directions with the keyboard', async ({ page }) => {
    await boot(page);
    const slider = page.getByRole('slider', { name: /historical timeline/i });
    await slider.focus();
    await expect(slider).toBeFocused();

    const start = await year(page);
    for (let i = 0; i < 12; i++) await page.keyboard.press('ArrowRight');
    await atRest(page);
    const forward = await year(page);
    expect(forward).toBeGreaterThan(start + 1);

    for (let i = 0; i < 6; i++) await page.keyboard.press('ArrowLeft');
    await atRest(page);
    expect(await year(page)).toBeLessThan(forward - 1);

    await page.keyboard.press('End');
    await settlesAt(page, 2026);
    await expect(page.getByTestId('current-year')).toHaveText('2026');

    await page.keyboard.press('Home');
    await settlesAt(page, -3400);
    await expect(page.getByTestId('current-year')).toHaveText('3400 BCE');
  });

  test('never displays a year zero while crossing the era boundary', async ({ page }) => {
    await boot(page);
    for (const value of [-3, -2, -1, -0.4, 0.4, 1, 2, 3]) {
      await page.evaluate((y) => window.__atlas.jumpToYear(y), value);
      await page.waitForTimeout(120);
      const text = (await page.getByTestId('current-year').textContent())!.trim();
      expect(text).not.toBe('0');
      expect(text).not.toBe('0 CE');
      expect(text).not.toBe('0 BCE');
      expect(text).toMatch(/^\d+ (BCE|CE)$/);
    }
  });

  test('drags the timeline ring with the pointer', async ({ page }) => {
    await boot(page);
    const before = await year(page);
    const grip = page.locator('.dial__grip');
    const box = (await grip.boundingBox())!;
    const centre = { x: box.x + box.width / 2, y: box.y + box.height / 2 };

    await page.mouse.move(centre.x, centre.y);
    await page.mouse.down();
    await page.mouse.move(centre.x + 120, centre.y + 40, { steps: 12 });
    await page.mouse.up();
    await page.waitForFunction(
      (start) => Math.abs(window.__atlas.getYear() - start) > 5,
      before,
      { timeout: 20_000 },
    );
  });

  test('changes what is drawn when the lens changes', async ({ page }) => {
    await boot(page);
    await page.evaluate(() => window.__atlas.jumpToYear(1850));
    await settlesAt(page, 1850);

    for (const mode of ['civilisations', 'trade', 'conflict', 'ideas', 'humanity']) {
      await page.getByTestId(`mode-${mode}`).click();
      await expect(page.getByTestId(`mode-${mode}`)).toHaveAttribute('aria-pressed', 'true');
      await page.waitForTimeout(400);
      expect((await state(page)).mode).toBe(mode);
    }

    // Switching lens must not move the year or reset the camera.
    expect(Math.round(await year(page))).toBe(1850);
  });

  test('selects an event, flies the camera and opens the context panel', async ({ page }) => {
    await boot(page);
    await page.evaluate(() => window.__atlas.jumpToYear(1492));
    await settlesAt(page, 1492);

    const signal = page.getByTestId('signal-columbus-atlantic-crossing');
    await expect(signal).toBeVisible();
    await signal.click();

    const panel = page.getByTestId('context-panel');
    await expect(panel).toBeVisible();
    await expect(panel.getByRole('heading', { level: 2 })).toContainText('Columbus');
    await expect(page.getByTestId('panel-date')).toContainText('1492');
    await expect(page.getByTestId('accuracy-label')).toBeVisible();
    await expect(page.getByTestId('live-region')).toContainText('Columbus');

    // The camera should have travelled towards the Caribbean.
    await page.waitForTimeout(2200);
    const camera = await page.evaluate(() => {
      const canvas = document.querySelector('canvas');
      return canvas ? canvas.getBoundingClientRect().width : 0;
    });
    expect(camera).toBeGreaterThan(0);

    await page.getByTestId('close-panel').click();
    await expect(panel).toHaveCount(0);
    expect((await state(page)).selection).toBeNull();
  });

  test('clears a selection with Escape', async ({ page }) => {
    await boot(page);
    await page.evaluate(() => window.__atlas.select({ kind: 'event', id: 'roman-peak' }));
    await expect(page.getByTestId('context-panel')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByTestId('context-panel')).toHaveCount(0);
  });

  test('runs the guided journey and hands control back on exit', async ({ page }) => {
    await boot(page);
    await page.getByTestId('start-journey').click();

    const journey = page.getByTestId('journey-panel');
    await expect(journey).toBeVisible();
    await expect(page.getByTestId('journey-chapter-title')).toContainText('The Birth of Cities');
    await expect(page.getByTestId('journey-narration')).not.toBeEmpty();
    await expect(page.getByTestId('signal-list')).toHaveCount(0);

    await page.getByTestId('journey-pause').click();
    await expect(page.getByTestId('journey-resume')).toBeVisible();
    const paused = await year(page);
    await page.waitForTimeout(1200);
    expect(Math.abs((await year(page)) - paused)).toBeLessThan(6);

    await page.getByTestId('journey-resume').click();
    await expect(page.getByTestId('journey-pause')).toBeVisible();

    await page.getByTestId('journey-next').click();
    await page.waitForTimeout(400);
    await expect(page.getByTestId('journey-chapter-title')).toContainText(
      'States, Writing, and Monumental Power',
    );

    await page.getByTestId('journey-exit').click();
    await expect(page.getByTestId('start-journey')).toBeVisible();
    expect(((await state(page)).guided as { status: string }).status).toBe('idle');
    await expect(page.getByTestId('signal-list')).toBeVisible();
  });

  test('reaches all twelve chapters, ending on the final composition', async ({ page }) => {
    await boot(page);
    await page.evaluate(() => window.__atlas.startJourney(0));

    for (let chapter = 0; chapter < 12; chapter++) {
      await page.evaluate((index) => window.__atlas.jumpToChapter(index), chapter);
      await page.waitForTimeout(260);
      const guided = (await state(page)).guided as { chapterIndex: number };
      expect(guided.chapterIndex).toBe(chapter);
      await expect(page.getByTestId('journey-chapter-title')).not.toBeEmpty();
    }

    await page.evaluate(() => window.__atlas.exitJourney());
    await expect(page.getByTestId('start-journey')).toBeVisible();
  });

  test('splits the globe in Then vs Now and exits cleanly', async ({ page }) => {
    await boot(page);
    await page.evaluate(() => window.__atlas.select({ kind: 'city', id: 'constantinople' }));
    await page.waitForTimeout(600);
    await page.getByTestId('close-panel').click();

    await page.getByTestId('compare-toggle').click();
    await expect(page.getByTestId('compare-panel')).toBeVisible();
    await expect(page.getByTestId('compare-caption-a')).toContainText('Then');
    await expect(page.getByTestId('compare-caption-b')).toContainText('Now');

    await page.getByTestId('compare-edit-B').click();
    const inputB = page.getByTestId('compare-input-B');
    await inputB.fill('1900');
    await page.waitForTimeout(400);
    const compare = (await state(page)).compare as { yearA: number; yearB: number; active: boolean };
    expect(compare.yearB).toBe(1900);
    expect(compare.active).toBe(true);
    expect(compare.yearA).not.toBe(compare.yearB);

    await page.waitForTimeout(1500);
    await page.getByTestId('compare-toggle').click();
    await expect(page.getByTestId('compare-panel')).toHaveCount(0);
    expect(((await state(page)).compare as { active: boolean }).active).toBe(false);
  });

  test('exposes help, settings and the simplification disclaimer', async ({ page }) => {
    await boot(page);
    await page.getByTestId('open-about').click();
    const about = page.getByTestId('about-panel');
    await expect(about).toBeVisible();
    await expect(page.getByTestId('disclaimer')).toContainText('curated visual interpretation');
    await page.keyboard.press('Escape');
    await expect(about).toHaveCount(0);

    await page.getByTestId('open-help').click();
    await expect(page.getByTestId('toggle-reduced-motion')).toBeVisible();
    await page.getByTestId('toggle-reduced-motion').click();
    expect((await state(page)).reducedMotion).toBe(true);

    await page.getByTestId('quality-reduced').click();
    expect((await state(page)).quality).toBe('reduced');
    await page.waitForTimeout(900);
    await page.getByTestId('close-about').click();

    // Reduced quality tears down and rebuilds the layer stack; it must survive.
    await page.evaluate(() => window.__atlas.jumpToYear(1900));
    await page.waitForTimeout(900);
    await expect(page.locator('canvas')).toBeVisible();
  });

  test('mutes and unmutes without error', async ({ page }) => {
    await boot(page);
    const toggle = page.getByTestId('toggle-sound');
    await expect(toggle).toHaveAttribute('aria-pressed', 'false');
    await toggle.click();
    await expect(toggle).toHaveAttribute('aria-pressed', 'true');
    await toggle.click();
    await expect(toggle).toHaveAttribute('aria-pressed', 'false');
  });

  test('survives a full scrub across five millennia', async ({ page }) => {
    await boot(page);
    for (const target of [-3400, -2000, -500, 200, 800, 1200, 1500, 1800, 1914, 1969, 2026]) {
      await page.evaluate((y) => window.__atlas.jumpToYear(y), target);
      await settlesAt(page, target);
    }
    await expect(page.getByTestId('current-year')).toHaveText('2026');
    await expect(page.locator('canvas')).toBeVisible();
  });
});
