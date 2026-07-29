import { describe, expect, it } from 'vitest';
import { eraLabel, formatYear, formatYearCompact, formatYearRange } from './formatYear';

describe('formatYear', () => {
  it('formats the examples from the interaction spec', () => {
    expect(formatYear(-3200)).toBe('3200 BCE');
    expect(formatYear(-500)).toBe('500 BCE');
    expect(formatYear(117)).toBe('117 CE');
    expect(formatYear(1453)).toBe('1453');
    expect(formatYear(1945)).toBe('1945');
    expect(formatYear(2026)).toBe('2026');
  });

  it('never displays year zero', () => {
    for (let value = -1.99; value <= 1.99; value += 0.13) {
      const formatted = formatYear(value);
      expect(formatted).not.toBe('0');
      expect(formatted).not.toMatch(/(^|\s)0(\s|$)/);
      expect(formatted).not.toBe('0 CE');
      expect(formatted).not.toBe('0 BCE');
    }
    expect(formatYear(-0.4)).toBe('1 BCE');
    expect(formatYear(0.4)).toBe('1 CE');
  });

  it('rounds to whole years', () => {
    expect(formatYear(1491.6)).toBe('1492');
    expect(formatYear(-3199.7)).toBe('3200 BCE');
  });

  it('handles non-finite input without throwing', () => {
    expect(formatYear(Number.NaN)).toBe('—');
    expect(formatYear(Number.POSITIVE_INFINITY)).toBe('—');
  });

  it('drops thousands separators so dates read as years', () => {
    expect(formatYear(-3200)).not.toContain(',');
    expect(formatYearCompact(-3000)).toBe('3000 BCE');
    expect(formatYearCompact(1500)).toBe('1500');
  });
});

describe('formatYearRange', () => {
  it('collapses a range with no end', () => {
    expect(formatYearRange(1453)).toBe('1453');
    expect(formatYearRange(1453, 1453)).toBe('1453');
  });

  it('shares the era when both ends are BCE', () => {
    expect(formatYearRange(-600, -200)).toBe('600–200 BCE');
  });

  it('keeps both eras when they differ', () => {
    expect(formatYearRange(-500, 500)).toBe('500 BCE – 500 CE');
  });
});

describe('eraLabel', () => {
  it('changes across the timeline', () => {
    const labels = [-3000, -500, 200, 800, 1200, 1600, 1850, 1950, 2020].map(eraLabel);
    expect(new Set(labels).size).toBe(labels.length);
  });
});
