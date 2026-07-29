import { beforeEach, describe, expect, it } from 'vitest';
import { timeClock } from './timeClock';
import { TIMELINE_END, TIMELINE_START, yearToT } from './timeMapping';

function settle(seconds = 3) {
  for (let elapsed = 0; elapsed < seconds; elapsed += 1 / 60) timeClock.tick(1 / 60);
}

describe('timeClock', () => {
  beforeEach(() => {
    timeClock.isDragging = false;
    timeClock.scripted = false;
    timeClock.reducedMotion = false;
    timeClock.jumpToYear(-3200);
  });

  it('eases towards the target rather than jumping', () => {
    timeClock.setTargetYear(1500);
    timeClock.tick(1 / 60);
    const afterOneFrame = timeClock.year;
    expect(afterOneFrame).toBeGreaterThan(-3200);
    expect(afterOneFrame).toBeLessThan(1000);
    settle();
    expect(timeClock.year).toBeCloseTo(1500, 0);
  });

  it('carries inertia after a flick and comes to rest', () => {
    timeClock.scripted = true; // suppress anchor snapping for a pure inertia check
    timeClock.setTargetT(0.5);
    timeClock.applyInertia(0.4);
    settle(0.5);
    expect(timeClock.targetT_).toBeGreaterThan(0.5);
    settle(6);
    expect(timeClock.isSettled).toBe(true);
  });

  it('drops inertia entirely in reduced motion', () => {
    timeClock.reducedMotion = true;
    timeClock.setTargetT(0.5);
    timeClock.applyInertia(0.9);
    const before = timeClock.targetT_;
    timeClock.tick(1 / 60);
    expect(Math.abs(timeClock.targetT_ - before)).toBeLessThan(0.02);
  });

  it('snaps to a nearby historical anchor once movement stops', () => {
    timeClock.setTargetT(yearToT(1489));
    timeClock.snapToAnchor();
    settle();
    expect(Math.round(timeClock.year)).toBe(1492);
  });

  it('leaves the timeline alone while the guided journey is driving it', () => {
    timeClock.scripted = true;
    timeClock.setTargetT(yearToT(1489));
    timeClock.snapToAnchor();
    settle();
    expect(Math.round(timeClock.year)).toBe(1489);
  });

  it('stays inside the timeline bounds', () => {
    timeClock.setTargetT(5);
    settle();
    expect(timeClock.year).toBeLessThanOrEqual(TIMELINE_END + 0.001);
    timeClock.setTargetT(-5);
    settle();
    expect(timeClock.year).toBeGreaterThanOrEqual(TIMELINE_START - 0.001);
  });

  it('notifies subscribers as time moves', () => {
    const seen: number[] = [];
    const unsubscribe = timeClock.subscribe((year) => seen.push(year));
    expect(seen).toHaveLength(1);
    timeClock.setTargetYear(0);
    settle(1);
    expect(seen.length).toBeGreaterThan(5);
    unsubscribe();
    const count = seen.length;
    timeClock.setTargetYear(1900);
    settle(1);
    expect(seen).toHaveLength(count);
  });
});
