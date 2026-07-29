import seed from './atlas.seed.json';
import extra from './atlas.extra.json';
import type {
  AtlasData,
  AtlasMeta,
  GuidedChapter,
  HistoricalCity,
  HistoricalEntity,
  HistoricalEvent,
  HistoricalMode,
  HistoricalRoute,
  IdeaDiffusion,
  TimeSnapshot,
  VisualCue,
} from '../types/history';
import { HISTORICAL_MODES } from '../types/history';

export interface ValidationIssue {
  collection: string;
  id: string;
  reason: string;
}

export interface ValidationResult {
  data: AtlasData;
  issues: ValidationIssue[];
}

const CUES: readonly VisualCue[] = ['pulse', 'wave', 'route', 'glow', 'fracture'];
const ROUTE_CATEGORIES = ['trade', 'migration', 'ideas', 'conflict', 'technology'] as const;

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);
const isFiniteNumber = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const isNonEmptyString = (v: unknown): v is string => typeof v === 'string' && v.length > 0;
const isLat = (v: unknown): v is number => isFiniteNumber(v) && v >= -90 && v <= 90;
const isLon = (v: unknown): v is number => isFiniteNumber(v) && v >= -180 && v <= 180;
const isMode = (v: unknown): v is HistoricalMode =>
  typeof v === 'string' && (HISTORICAL_MODES as readonly string[]).includes(v);

const asStringArray = (v: unknown): string[] =>
  Array.isArray(v) ? v.filter(isNonEmptyString) : [];

/**
 * Runs every collection through a shape check. Entries that fail are dropped and
 * reported rather than thrown, so one bad content edit can never take the scene
 * down — it only removes itself from the globe.
 */
export function validateAtlas(rawSeed: unknown, rawExtra: unknown): ValidationResult {
  const issues: ValidationIssue[] = [];
  const fail = (collection: string, id: string, reason: string) => {
    issues.push({ collection, id, reason });
    return false;
  };

  const seedObj = isRecord(rawSeed) ? rawSeed : {};
  const extraObj = isRecord(rawExtra) ? rawExtra : {};

  const meta: AtlasMeta = {
    title: 'Atlas of Time',
    tagline: 'Five thousand years. One living world.',
    timelineStart: -3200,
    timelineEnd: 2026,
    version: 'unknown',
    disclaimer:
      'This dataset is a curated visual interpretation and should not be treated as a definitive scholarly atlas.',
    ...(isRecord(seedObj.meta) ? (seedObj.meta as Partial<AtlasMeta>) : {}),
  };
  if (!isFiniteNumber(meta.timelineStart) || !isFiniteNumber(meta.timelineEnd)) {
    meta.timelineStart = -3200;
    meta.timelineEnd = 2026;
    issues.push({ collection: 'meta', id: 'timeline', reason: 'invalid range, using default' });
  }

  const arr = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);

  // ---- chapters -----------------------------------------------------------
  const chapterMeta = isRecord(extraObj.chapterMeta) ? extraObj.chapterMeta : {};
  const chapters: GuidedChapter[] = [];
  for (const raw of arr(seedObj.chapters)) {
    if (!isRecord(raw)) continue;
    const id = isNonEmptyString(raw.id) ? raw.id : '(missing id)';
    if (!isNonEmptyString(raw.id)) {
      fail('chapters', id, 'missing id');
      continue;
    }
    if (!isNonEmptyString(raw.title) || !isNonEmptyString(raw.narration)) {
      fail('chapters', id, 'missing title or narration');
      continue;
    }
    if (!isFiniteNumber(raw.startYear) || !isFiniteNumber(raw.endYear)) {
      fail('chapters', id, 'invalid year range');
      continue;
    }
    const beats = arr(raw.cameraBeats)
      .filter(isRecord)
      .filter((b) => isLat(b.lat) && isLon(b.lon))
      .map((b) => ({
        lat: b.lat as number,
        lon: b.lon as number,
        distance: isFiniteNumber(b.distance) ? Math.min(6, Math.max(1.5, b.distance)) : 2.4,
        durationMs: isFiniteNumber(b.durationMs) ? b.durationMs : 2400,
        holdMs: isFiniteNumber(b.holdMs) ? b.holdMs : 1800,
      }));
    if (beats.length === 0) {
      fail('chapters', id, 'no usable camera beats');
      continue;
    }
    const cm = isRecord(chapterMeta[id]) ? (chapterMeta[id] as Record<string, unknown>) : {};
    chapters.push({
      id: raw.id,
      order: isFiniteNumber(raw.order) ? raw.order : chapters.length + 1,
      title: raw.title,
      startYear: raw.startYear,
      endYear: raw.endYear,
      narration: raw.narration,
      focusEventIds: asStringArray(raw.focusEventIds),
      cameraBeats: beats,
      mode: isMode(cm.mode) ? cm.mode : 'civilisations',
    });
  }
  chapters.sort((a, b) => a.order - b.order);

  // ---- entities -----------------------------------------------------------
  const overlays = isRecord(extraObj.entityOverlays) ? extraObj.entityOverlays : {};
  const entities: HistoricalEntity[] = [];
  for (const raw of arr(seedObj.entities)) {
    if (!isRecord(raw) || !isNonEmptyString(raw.id)) continue;
    const id = raw.id;
    if (!isNonEmptyString(raw.name) || !isFiniteNumber(raw.startYear) || !isFiniteNumber(raw.endYear)) {
      fail('entities', id, 'missing name or year range');
      continue;
    }
    if (raw.endYear <= raw.startYear) {
      fail('entities', id, 'endYear must follow startYear');
      continue;
    }
    if (!isLat(raw.anchorLat) || !isLon(raw.anchorLon)) {
      fail('entities', id, 'invalid anchor coordinates');
      continue;
    }
    const overlay = isRecord(overlays[id]) ? (overlays[id] as Record<string, unknown>) : {};
    const masksSource = Array.isArray(overlay.countryCodeMasks)
      ? overlay.countryCodeMasks
      : arr(raw.countryCodeMasks);
    const masks = masksSource
      .filter(isRecord)
      .filter((m) => isFiniteNumber(m.year) && Array.isArray(m.countryCodes))
      .map((m) => ({
        year: m.year as number,
        countryCodes: asStringArray(m.countryCodes),
        opacity: isFiniteNumber(m.opacity) ? m.opacity : 1,
        note: isNonEmptyString(m.note) ? m.note : undefined,
      }))
      .sort((a, b) => a.year - b.year);
    const fields = arr(overlay.influenceFields)
      .filter(isRecord)
      .filter((f) => isLat(f.lat) && isLon(f.lon) && isFiniteNumber(f.radiusKm))
      .map((f) => ({
        lat: f.lat as number,
        lon: f.lon as number,
        radiusKm: Math.max(50, f.radiusKm as number),
        strength: isFiniteNumber(f.strength) ? f.strength : 1,
        fromYear: isFiniteNumber(f.fromYear) ? f.fromYear : undefined,
      }));
    const palette = asStringArray(raw.palette);
    entities.push({
      id,
      name: raw.name,
      startYear: raw.startYear,
      endYear: raw.endYear,
      region: isNonEmptyString(raw.region) ? raw.region : 'Unspecified',
      palette: palette.length > 0 ? palette : ['#9AA7B4'],
      anchorLat: raw.anchorLat,
      anchorLon: raw.anchorLon,
      summary: isNonEmptyString(raw.summary) ? raw.summary : '',
      modeTags: arr(raw.modeTags).filter(isMode),
      countryCodeMasks: masks,
      influenceFields: fields,
      accuracyLabel: isNonEmptyString(overlay.accuracyLabel)
        ? overlay.accuracyLabel
        : 'Approximate territorial extent',
    });
  }

  // ---- cities -------------------------------------------------------------
  const cities: HistoricalCity[] = [];
  const citySeen = new Set<string>();
  for (const raw of [...arr(seedObj.cities), ...arr(extraObj.cities)]) {
    if (!isRecord(raw) || !isNonEmptyString(raw.id)) continue;
    const id = raw.id;
    if (citySeen.has(id)) {
      fail('cities', id, 'duplicate id');
      continue;
    }
    if (!isNonEmptyString(raw.name) || !isLat(raw.lat) || !isLon(raw.lon)) {
      fail('cities', id, 'missing name or invalid coordinates');
      continue;
    }
    if (!isFiniteNumber(raw.startYear)) {
      fail('cities', id, 'missing startYear');
      continue;
    }
    const importance = isFiniteNumber(raw.importance)
      ? (Math.min(5, Math.max(1, Math.round(raw.importance))) as HistoricalCity['importance'])
      : 3;
    citySeen.add(id);
    cities.push({
      id,
      name: raw.name,
      lat: raw.lat,
      lon: raw.lon,
      startYear: raw.startYear,
      endYear: isFiniteNumber(raw.endYear) ? raw.endYear : undefined,
      importance,
      chapterIds: asStringArray(raw.chapterIds),
      modernFrom: isFiniteNumber(raw.modernFrom) ? raw.modernFrom : undefined,
    });
  }

  // ---- events -------------------------------------------------------------
  const chapterIds = new Set(chapters.map((c) => c.id));
  const events: HistoricalEvent[] = [];
  for (const raw of arr(seedObj.events)) {
    if (!isRecord(raw) || !isNonEmptyString(raw.id)) continue;
    const id = raw.id;
    if (!isNonEmptyString(raw.title) || !isFiniteNumber(raw.year)) {
      fail('events', id, 'missing title or year');
      continue;
    }
    if (!isLat(raw.lat) || !isLon(raw.lon)) {
      fail('events', id, 'invalid coordinates');
      continue;
    }
    if (!isMode(raw.category)) {
      fail('events', id, `unknown category "${String(raw.category)}"`);
      continue;
    }
    if (isNonEmptyString(raw.chapterId) && !chapterIds.has(raw.chapterId)) {
      fail('events', id, `references unknown chapter "${raw.chapterId}"`);
      continue;
    }
    const cue = CUES.includes(raw.visualCue as VisualCue) ? (raw.visualCue as VisualCue) : 'pulse';
    events.push({
      id,
      title: raw.title,
      year: raw.year,
      endYear: isFiniteNumber(raw.endYear) && raw.endYear > raw.year ? raw.endYear : undefined,
      lat: raw.lat,
      lon: raw.lon,
      region: isNonEmptyString(raw.region) ? raw.region : 'Unspecified',
      category: raw.category,
      chapterId: isNonEmptyString(raw.chapterId) ? raw.chapterId : '',
      summary: isNonEmptyString(raw.summary) ? raw.summary : '',
      significance: isNonEmptyString(raw.significance) ? raw.significance : '',
      visualCue: cue,
      relatedEntityIds: asStringArray(raw.relatedEntityIds),
      accuracyLabel: isNonEmptyString(raw.accuracyLabel)
        ? raw.accuracyLabel
        : 'Curated historical overview',
    });
  }
  events.sort((a, b) => a.year - b.year);

  // ---- routes -------------------------------------------------------------
  const overrides = isRecord(extraObj.routeOverrides) ? extraObj.routeOverrides : {};
  const routes: HistoricalRoute[] = [];
  const routeSeen = new Set<string>();
  for (const raw of [...arr(seedObj.routes), ...arr(extraObj.routes)]) {
    if (!isRecord(raw) || !isNonEmptyString(raw.id)) continue;
    const id = raw.id;
    if (routeSeen.has(id)) {
      fail('routes', id, 'duplicate id');
      continue;
    }
    if (!isFiniteNumber(raw.startYear) || !isFiniteNumber(raw.endYear)) {
      fail('routes', id, 'invalid year range');
      continue;
    }
    const points = arr(raw.points)
      .filter(isRecord)
      .filter((p) => isLat(p.lat) && isLon(p.lon))
      .map((p) => ({ lat: p.lat as number, lon: p.lon as number }));
    if (points.length < 2) {
      fail('routes', id, 'fewer than two valid points');
      continue;
    }
    const category = (ROUTE_CATEGORIES as readonly string[]).includes(raw.category as string)
      ? (raw.category as HistoricalRoute['category'])
      : 'trade';
    const ov = isRecord(overrides[id]) ? (overrides[id] as Record<string, unknown>) : {};
    routeSeen.add(id);
    routes.push({
      id,
      name: isNonEmptyString(raw.name) ? raw.name : id,
      startYear: raw.startYear,
      endYear: raw.endYear,
      category,
      points,
      summary: isNonEmptyString(raw.summary) ? raw.summary : '',
      intensity: isFiniteNumber(raw.intensity) ? Math.min(1, Math.max(0.05, raw.intensity)) : 0.6,
      accuracyLabel: isNonEmptyString(raw.accuracyLabel)
        ? raw.accuracyLabel
        : 'Stylised route reconstruction',
      arcHeight: isFiniteNumber(ov.arcHeight)
        ? (ov.arcHeight as number)
        : isFiniteNumber(raw.arcHeight)
          ? raw.arcHeight
          : 0.14,
    });
  }

  // ---- idea diffusions ----------------------------------------------------
  const ideas: IdeaDiffusion[] = [];
  for (const raw of arr(extraObj.ideas)) {
    if (!isRecord(raw) || !isNonEmptyString(raw.id)) continue;
    if (!isLat(raw.lat) || !isLon(raw.lon) || !isFiniteNumber(raw.startYear)) {
      fail('ideas', raw.id, 'invalid origin or start year');
      continue;
    }
    ideas.push({
      id: raw.id,
      name: isNonEmptyString(raw.name) ? raw.name : raw.id,
      lat: raw.lat,
      lon: raw.lon,
      startYear: raw.startYear,
      spreadYears: isFiniteNumber(raw.spreadYears) ? Math.max(1, raw.spreadYears) : 500,
      maxRadiusKm: isFiniteNumber(raw.maxRadiusKm) ? Math.max(100, raw.maxRadiusKm) : 3000,
      endYear: isFiniteNumber(raw.endYear) ? raw.endYear : undefined,
      color: isNonEmptyString(raw.color) ? raw.color : '#9CC7DE',
      summary: isNonEmptyString(raw.summary) ? raw.summary : '',
      accuracyLabel: isNonEmptyString(raw.accuracyLabel)
        ? raw.accuracyLabel
        : 'Curated historical overview',
    });
  }
  ideas.sort((a, b) => a.startYear - b.startYear);

  // ---- snapshots ----------------------------------------------------------
  const snapshots: TimeSnapshot[] = arr(seedObj.snapshots)
    .filter(isRecord)
    .filter((s) => isFiniteNumber(s.year))
    .map((s) => ({
      year: s.year as number,
      label: isNonEmptyString(s.label) ? s.label : '',
      description: isNonEmptyString(s.description) ? s.description : '',
    }))
    .sort((a, b) => a.year - b.year);

  return {
    data: { meta, chapters, entities, cities, events, routes, snapshots, ideas },
    issues,
  };
}

const result = validateAtlas(seed, extra);

if (result.issues.length > 0 && import.meta.env?.DEV) {
  console.warn('[atlas] dropped invalid content entries:', result.issues);
}

export const atlas: AtlasData = result.data;
export const atlasIssues: ValidationIssue[] = result.issues;

export const eventById = new Map(atlas.events.map((e) => [e.id, e]));
export const cityById = new Map(atlas.cities.map((c) => [c.id, c]));
export const entityById = new Map(atlas.entities.map((e) => [e.id, e]));
export const routeById = new Map(atlas.routes.map((r) => [r.id, r]));
export const chapterById = new Map(atlas.chapters.map((c) => [c.id, c]));
