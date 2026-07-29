import { describe, expect, it } from 'vitest';
import seed from './atlas.seed.json';
import extra from './atlas.extra.json';
import { atlas, atlasIssues, validateAtlas } from './atlas';
import { HISTORICAL_MODES } from '../types/history';
import { TIMELINE_END, TIMELINE_START } from '../systems/time/timeMapping';

describe('seed validation', () => {
  it('accepts the shipped dataset without dropping anything', () => {
    expect(atlasIssues).toEqual([]);
    expect(atlas.chapters).toHaveLength(12);
    expect(atlas.entities.length).toBeGreaterThanOrEqual(25);
    expect(atlas.events.length).toBeGreaterThanOrEqual(50);
    expect(atlas.cities.length).toBeGreaterThan(80);
    expect(atlas.routes.length).toBeGreaterThan(20);
    expect(atlas.ideas.length).toBeGreaterThan(10);
    expect(atlas.snapshots).toHaveLength(8);
  });

  it('orders guided chapters and covers the whole timeline', () => {
    const orders = atlas.chapters.map((chapter) => chapter.order);
    expect(orders).toEqual([...orders].sort((a, b) => a - b));
    expect(new Set(orders).size).toBe(orders.length);
    expect(atlas.chapters[0].startYear).toBeLessThanOrEqual(-3000);
    expect(atlas.chapters.at(-1)!.endYear).toBeGreaterThanOrEqual(2020);
    for (const chapter of atlas.chapters) {
      expect(chapter.cameraBeats.length).toBeGreaterThan(0);
      expect(chapter.narration.split(/\s+/).length).toBeLessThanOrEqual(90);
      expect(HISTORICAL_MODES).toContain(chapter.mode!);
    }
  });

  it('keeps every entry inside the timeline and on the globe', () => {
    for (const event of atlas.events) {
      expect(event.year).toBeGreaterThanOrEqual(TIMELINE_START);
      expect(event.year).toBeLessThanOrEqual(TIMELINE_END);
      expect(Math.abs(event.lat)).toBeLessThanOrEqual(90);
      expect(Math.abs(event.lon)).toBeLessThanOrEqual(180);
    }
    for (const city of atlas.cities) {
      expect(Math.abs(city.lat)).toBeLessThanOrEqual(90);
      expect(Math.abs(city.lon)).toBeLessThanOrEqual(180);
    }
    for (const route of atlas.routes) {
      expect(route.points.length).toBeGreaterThanOrEqual(2);
      expect(route.endYear).toBeGreaterThan(route.startYear);
    }
  });

  it('honours the authored copy limits', () => {
    const words = (text: string) => text.trim().split(/\s+/).filter(Boolean).length;
    for (const event of atlas.events) {
      expect(words(event.summary), `${event.id} summary`).toBeLessThanOrEqual(35);
      expect(words(event.significance), `${event.id} significance`).toBeLessThanOrEqual(70);
    }
    for (const entity of atlas.entities) {
      expect(words(entity.summary), `${entity.id} summary`).toBeLessThanOrEqual(60);
    }
    for (const route of atlas.routes) {
      expect(words(route.summary), `${route.id} summary`).toBeLessThanOrEqual(45);
    }
  });

  it('labels every interpretive layer', () => {
    for (const entity of atlas.entities) expect(entity.accuracyLabel).toBeTruthy();
    for (const route of atlas.routes) expect(route.accuracyLabel).toBeTruthy();
    for (const event of atlas.events) expect(event.accuracyLabel).toBeTruthy();
  });

  it('gives every formation something to draw', () => {
    for (const entity of atlas.entities) {
      const masks = entity.countryCodeMasks ?? [];
      const fields = entity.influenceFields ?? [];
      expect(masks.length + fields.length, `${entity.id} has no overlay`).toBeGreaterThan(0);
    }
  });

  it('keeps the event set globally balanced', () => {
    const buckets = { africa: 0, asia: 0, europe: 0, americas: 0, oceania: 0 };
    for (const { lat, lon } of atlas.events) {
      if (lat < 37 && lat > -35 && lon > -20 && lon < 52) buckets.africa++;
      else if (lon > 25 && lon < 150 && lat > -12) buckets.asia++;
      else if (lon > -25 && lon < 45 && lat >= 35) buckets.europe++;
      else if (lon <= -25) buckets.americas++;
      else buckets.oceania++;
    }
    expect(buckets.africa).toBeGreaterThan(2);
    expect(buckets.asia).toBeGreaterThan(10);
    expect(buckets.americas).toBeGreaterThan(3);
  });
});

describe('validateAtlas', () => {
  it('drops malformed entries instead of throwing', () => {
    const broken = {
      ...seed,
      events: [
        ...(seed as { events: unknown[] }).events,
        { id: 'no-title', year: 1000, lat: 0, lon: 0, category: 'trade' },
        { id: 'bad-coords', title: 'Nowhere', year: 1000, lat: 999, lon: 0, category: 'trade' },
        { id: 'bad-category', title: 'Unknown', year: 1000, lat: 0, lon: 0, category: 'weather' },
        { id: 'bad-chapter', title: 'Orphan', year: 1, lat: 0, lon: 0, category: 'trade', chapterId: 'nope' },
        'not an object',
        null,
      ],
      routes: [
        ...(seed as { routes: unknown[] }).routes,
        { id: 'one-point', startYear: 0, endYear: 10, points: [{ lat: 0, lon: 0 }] },
      ],
    };

    const result = validateAtlas(broken, extra);
    const ids = result.data.events.map((event) => event.id);
    expect(ids).not.toContain('no-title');
    expect(ids).not.toContain('bad-coords');
    expect(ids).not.toContain('bad-category');
    expect(ids).not.toContain('bad-chapter');
    expect(result.data.routes.map((route) => route.id)).not.toContain('one-point');
    expect(result.issues.length).toBeGreaterThanOrEqual(5);
    expect(result.data.events.length).toBeGreaterThan(40);
  });

  it('survives completely absent input', () => {
    const result = validateAtlas(null, undefined);
    expect(result.data.chapters).toEqual([]);
    expect(result.data.events).toEqual([]);
    expect(result.data.meta.timelineStart).toBe(-3200);
  });

  it('repairs an invalid timeline range', () => {
    const result = validateAtlas({ meta: { timelineStart: 'x', timelineEnd: null } }, {});
    expect(result.data.meta.timelineStart).toBe(-3200);
    expect(result.data.meta.timelineEnd).toBe(2026);
    expect(result.issues.some((issue) => issue.collection === 'meta')).toBe(true);
  });
});
