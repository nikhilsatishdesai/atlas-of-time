import { describe, expect, it } from 'vitest';
import { ABSOLUTE_MIN_DISTANCE, distanceForViewport, projectedRadiusPx } from './framing';

const FOV = 32;

const VIEWPORTS: Array<[string, number, number]> = [
  ['desktop', 1440, 900],
  ['laptop', 1366, 768],
  ['wide', 1920, 1080],
  ['tablet portrait', 834, 1112],
  ['phone', 390, 844],
  ['small phone', 360, 640],
  ['landscape phone', 844, 390],
];

describe('globe framing', () => {
  it.each(VIEWPORTS)('frames the globe inside %s', (_name, width, height) => {
    const distance = distanceForViewport(width, height, FOV);
    const diameter = projectedRadiusPx(distance, height, FOV) * 2;

    // Always meaningfully large, and never overflowing the viewport.
    expect(diameter).toBeGreaterThan(Math.min(width, height) * 0.42);
    expect(diameter).toBeLessThanOrEqual(width + 1);
    expect(diameter).toBeLessThanOrEqual(height + 1);
    expect(distance).toBeGreaterThan(ABSOLUTE_MIN_DISTANCE);
  });

  it('leaves room for the timeline ring on desktop', () => {
    // The ring is drawn at 46.2% of a square that is min(78vh, 86vw).
    for (const [, width, height] of VIEWPORTS.filter(([, w]) => w >= 900)) {
      const dialSize = Math.min(height * 0.78, width * 0.86);
      const ringRadius = dialSize * 0.462;
      const globeRadius = projectedRadiusPx(distanceForViewport(width, height, FOV), height, FOV);
      // Including the atmosphere shell at 1.055.
      expect(globeRadius * 1.055).toBeLessThan(ringRadius);
    }
  });

  it('gives narrow screens a wider globe than the desktop proportion', () => {
    const phone = projectedRadiusPx(distanceForViewport(390, 844, FOV), 844, FOV) * 2;
    expect(phone / 390).toBeGreaterThan(0.85);
  });

  it('is monotonic — a bigger target means a nearer camera', () => {
    const near = distanceForViewport(1440, 900, FOV);
    const far = distanceForViewport(1440, 600, FOV);
    expect(projectedRadiusPx(near, 900, FOV)).toBeGreaterThan(projectedRadiusPx(far, 600, FOV));
  });

  it('never returns a distance that would clip into the globe', () => {
    expect(distanceForViewport(1, 1, FOV)).toBeGreaterThan(1.05);
    expect(distanceForViewport(0, 0, FOV)).toBeGreaterThan(1.05);
    expect(Number.isFinite(distanceForViewport(0, 0, FOV))).toBe(true);
  });
});
