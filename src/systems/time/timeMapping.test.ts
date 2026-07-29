import { describe, expect, it } from 'vitest';
import {
  TIMELINE_ANCHORS,
  TIMELINE_END,
  TIMELINE_START,
  buildTicks,
  clampYear,
  nearestAnchor,
  tToYear,
  yearToT,
  yearsPerT,
} from './timeMapping';

describe('timeline mapping', () => {
  it('anchors the ends of the ring', () => {
    expect(yearToT(TIMELINE_START)).toBeCloseTo(0, 6);
    expect(yearToT(TIMELINE_END)).toBeCloseTo(1, 6);
    expect(tToYear(0)).toBeCloseTo(TIMELINE_START, 6);
    expect(tToYear(1)).toBeCloseTo(TIMELINE_END, 6);
  });

  it('round-trips years through normalised space', () => {
    for (const year of [-3200, -2000, -500, -1, 1, 117, 1000, 1453, 1800, 1914, 1991, 2026]) {
      expect(tToYear(yearToT(year))).toBeCloseTo(year, 5);
    }
  });

  it('is monotonic', () => {
    let previous = -Infinity;
    for (let year = TIMELINE_START; year <= TIMELINE_END; year += 17) {
      const t = yearToT(year);
      expect(t).toBeGreaterThan(previous);
      previous = t;
    }
  });

  it('clamps out-of-range input', () => {
    expect(clampYear(-9999)).toBe(TIMELINE_START);
    expect(clampYear(9999)).toBe(TIMELINE_END);
    expect(clampYear(Number.NaN)).toBe(TIMELINE_START);
    expect(yearToT(-9999)).toBe(0);
    expect(tToYear(-3)).toBeCloseTo(TIMELINE_START, 6);
    expect(tToYear(3)).toBeCloseTo(TIMELINE_END, 6);
  });

  it('gives recent centuries more ring travel than ancient millennia', () => {
    // 8% of the ring covers 35 years after 1991; 25% covers the 2,900 before 500 BCE.
    const modernSpan = yearToT(2026) - yearToT(1991);
    const ancientSpan = yearToT(-500) - yearToT(TIMELINE_START);
    expect(modernSpan).toBeGreaterThan(0.07);
    expect(ancientSpan).toBeCloseTo(0.25, 2);
    expect(yearsPerT(2000)).toBeLessThan(yearsPerT(-2000) / 10);
  });

  it('snaps only to nearby anchors', () => {
    expect(nearestAnchor(1492)?.year).toBe(1492);
    expect(nearestAnchor(1490)?.year).toBe(1492);
    expect(nearestAnchor(-2222, 0.0005)).toBeUndefined();
  });

  it('places every anchor inside the timeline', () => {
    for (const anchor of TIMELINE_ANCHORS) {
      expect(anchor.year).toBeGreaterThanOrEqual(TIMELINE_START);
      expect(anchor.year).toBeLessThanOrEqual(TIMELINE_END);
      expect(anchor.label.length).toBeGreaterThan(0);
    }
  });

  it('builds ticks that are ordered, unique and in range', () => {
    const ticks = buildTicks();
    expect(ticks.length).toBeGreaterThan(30);
    const years = ticks.map((tick) => tick.year);
    expect(new Set(years).size).toBe(years.length);
    for (let i = 1; i < ticks.length; i++) {
      expect(ticks[i].year).toBeGreaterThan(ticks[i - 1].year);
      expect(ticks[i].t).toBeGreaterThanOrEqual(0);
      expect(ticks[i].t).toBeLessThanOrEqual(1);
    }
  });
});
