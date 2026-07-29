import { describe, expect, it } from 'vitest';
import { atlas } from '../../data/atlas';
import { GUIDED_TARGET_MS, buildGuidedPlan, planDuration } from './guidedRunner';

describe('guided journey plan', () => {
  const plan = buildGuidedPlan(atlas.chapters);

  it('runs for about ten minutes', () => {
    const total = planDuration(plan);
    expect(total).toBeGreaterThan(9 * 60_000);
    expect(total).toBeLessThan(12 * 60_000);
    expect(Math.abs(total - GUIDED_TARGET_MS)).toBeLessThan(60_000);
  });

  it('reaches every chapter in order', () => {
    const chapterOrder = plan
      .map((step) => step.chapterIndex)
      .filter((value, index, all) => index === 0 || value !== all[index - 1]);
    expect(chapterOrder).toEqual(atlas.chapters.map((_, index) => index));
  });

  it('opens with an intro and closes on the final composition', () => {
    expect(plan[0].phase).toBe('intro');
    expect(plan.at(-1)!.phase).toBe('final');
    expect(plan.at(-1)!.toYear).toBeGreaterThanOrEqual(2020);
  });

  it('gives every chapter an intro, its beats and an outro', () => {
    atlas.chapters.forEach((chapter, index) => {
      const steps = plan.filter((step) => step.chapterIndex === index);
      expect(steps.filter((step) => step.phase === 'beat')).toHaveLength(
        chapter.cameraBeats.length,
      );
      expect(steps.some((step) => step.phase === 'intro')).toBe(true);
      expect(steps.some((step) => step.phase === 'outro')).toBe(true);
    });
  });

  it('advances the timeline monotonically within each chapter', () => {
    for (let index = 0; index < atlas.chapters.length; index++) {
      const beats = plan.filter((step) => step.chapterIndex === index && step.phase === 'beat');
      for (let i = 1; i < beats.length; i++) {
        expect(beats[i].toYear).toBeGreaterThan(beats[i - 1].toYear);
      }
      const chapter = atlas.chapters[index];
      expect(beats[0].fromYear).toBeCloseTo(chapter.startYear, 5);
      expect(beats.at(-1)!.toYear).toBeCloseTo(chapter.endYear, 5);
    }
  });

  it('keeps every step positive and its camera on the globe', () => {
    for (const step of plan) {
      expect(step.durationMs).toBeGreaterThan(0);
      expect(step.moveMs).toBeGreaterThan(0);
      expect(step.moveMs).toBeLessThanOrEqual(step.durationMs);
      expect(Math.abs(step.lat)).toBeLessThanOrEqual(90);
      expect(Math.abs(step.lon)).toBeLessThanOrEqual(180);
      expect(step.distance).toBeGreaterThan(1.5);
    }
  });

  it('scales holds to hit a requested running time', () => {
    const short = planDuration(buildGuidedPlan(atlas.chapters, { targetMs: 5 * 60_000 }));
    const long = planDuration(buildGuidedPlan(atlas.chapters, { targetMs: 12 * 60_000 }));
    expect(short).toBeLessThan(long);
  });

  it('returns an empty plan for empty content', () => {
    expect(buildGuidedPlan([])).toEqual([]);
  });
});
