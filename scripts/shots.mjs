/**
 * Visual inspection helper. Drives a running server through a set of states and
 * writes screenshots so layout and art direction can be reviewed without a
 * display attached.
 *
 *   node scripts/shots.mjs [baseUrl] [outDir] [sceneFilter]
 */
import { chromium } from '@playwright/test';
import { mkdir } from 'node:fs/promises';

const baseUrl = process.argv[2] ?? 'http://127.0.0.1:5173';
const outDir = process.argv[3] ?? 'shots';
const filter = process.argv[4] ?? '';

const SCENES = [
  { name: '01-arrival', width: 1440, height: 900, year: null, mode: null, wait: 3200 },
  { name: '02-classical', width: 1440, height: 900, year: 117, mode: 'civilisations' },
  { name: '03-trade-1000', width: 1440, height: 900, year: 1000, mode: 'trade' },
  { name: '04-ideas-800', width: 1440, height: 900, year: 800, mode: 'ideas' },
  { name: '05-conflict-1941', width: 1440, height: 900, year: 1941, mode: 'conflict' },
  { name: '06-humanity-2020', width: 1440, height: 900, year: 2020, mode: 'humanity' },
  { name: '07-bronze-age', width: 1440, height: 900, year: -2500, mode: 'civilisations' },
  { name: '08-selection', width: 1440, height: 900, year: 1492, mode: 'trade', select: { kind: 'event', id: 'columbus-atlantic-crossing' }, wait: 3400 },
  { name: '09-compare', width: 1440, height: 900, year: 1500, mode: 'civilisations', compare: { active: true, yearA: 1500, yearB: 2026, anchorLat: 41, anchorLon: 29, anchorLabel: 'Constantinople / Istanbul' }, wait: 3600 },
  { name: '10-journey', width: 1440, height: 900, journey: 6, wait: 4200 },
  { name: '10b-journey-final', width: 1440, height: 900, journey: 11, wait: 9000 },
  { name: '10c-reduced', width: 1440, height: 900, year: 1969, mode: 'humanity', reduced: true, wait: 3000 },
  { name: '11-laptop', width: 1366, height: 768, year: 1500, mode: 'trade' },
  { name: '12-tablet', width: 834, height: 1112, year: 1500, mode: 'civilisations' },
  { name: '13-mobile', width: 390, height: 844, year: 1900, mode: 'humanity' },
  { name: '14-mobile-panel', width: 390, height: 844, year: 1900, mode: 'humanity', select: { kind: 'event', id: 'railway-expansion' }, wait: 3200 },
];

await mkdir(outDir, { recursive: true });

const browser = await chromium.launch({
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});

let failures = 0;

for (const scene of SCENES) {
  if (filter && !scene.name.includes(filter)) continue;
  const context = await browser.newContext({
    viewport: { width: scene.width, height: scene.height },
    deviceScaleFactor: 1,
    hasTouch: scene.width < 900,
    isMobile: scene.width < 900,
  });
  const page = await context.newPage();
  page.on('pageerror', (error) => {
    failures++;
    console.error(`[${scene.name}] page error: ${error.message}`);
  });
  page.on('console', (message) => {
    if (message.type() === 'error') {
      failures++;
      console.error(`[${scene.name}] console error: ${message.text()}`);
    }
  });

  await page.goto(baseUrl, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('[data-testid="date-readout"]', { timeout: 40_000 });
  await page.waitForTimeout(600);

  if (scene.mode) await page.click(`[data-testid="mode-${scene.mode}"]`);
  if (scene.year !== null && scene.year !== undefined) {
    await page.evaluate((year) => window.__atlas.jumpToYear(year), scene.year);
  }
  if (scene.compare) {
    await page.evaluate((patch) => window.__atlas.setCompare(patch), scene.compare);
  }
  if (scene.select) {
    await page.evaluate((selection) => window.__atlas.select(selection), scene.select);
  }
  if (scene.journey !== undefined) {
    await page.evaluate((chapter) => window.__atlas.startJourney(chapter), scene.journey);
  }
  if (scene.reduced) {
    await page.click('[data-testid="open-help"]');
    await page.click('[data-testid="toggle-reduced-motion"]');
    await page.click('[data-testid="quality-reduced"]');
    await page.click('[data-testid="close-about"]');
  }

  await page.waitForTimeout(scene.wait ?? 2400);
  await page.screenshot({ path: `${outDir}/${scene.name}.png` });
  console.log(`captured ${scene.name} (${scene.width}x${scene.height})`);
  await context.close();
}

await browser.close();
console.log(failures > 0 ? `finished with ${failures} console/page errors` : 'finished with no errors');
