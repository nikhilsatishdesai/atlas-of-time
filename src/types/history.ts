export type HistoricalMode = 'civilisations' | 'trade' | 'conflict' | 'ideas' | 'humanity';

export const HISTORICAL_MODES: readonly HistoricalMode[] = [
  'civilisations',
  'trade',
  'conflict',
  'ideas',
  'humanity',
] as const;

export type VisualCue = 'pulse' | 'wave' | 'route' | 'glow' | 'fracture';

export type RouteCategory = 'trade' | 'migration' | 'ideas' | 'conflict' | 'technology';

export interface HistoricalEvent {
  id: string;
  title: string;
  year: number;
  endYear?: number;
  lat: number;
  lon: number;
  region: string;
  category: HistoricalMode;
  chapterId: string;
  summary: string;
  significance: string;
  visualCue: VisualCue;
  relatedEntityIds: string[];
  accuracyLabel?: string;
}

/** A set of modern country polygons standing in for an approximate historical extent. */
export interface EntityMaskSnapshot {
  year: number;
  countryCodes: string[];
  opacity?: number;
  note?: string;
}

/**
 * A soft radial presence on the sphere. Used where a modern-country mask would
 * badly overstate an extent — river-valley civilisations, maritime networks,
 * scholarly systems — so the overlay reads as influence rather than sovereignty.
 */
export interface InfluenceField {
  lat: number;
  lon: number;
  radiusKm: number;
  strength?: number;
  fromYear?: number;
}

export interface HistoricalEntity {
  id: string;
  name: string;
  startYear: number;
  endYear: number;
  region: string;
  palette: string[];
  anchorLat: number;
  anchorLon: number;
  summary: string;
  modeTags: HistoricalMode[];
  countryCodeMasks?: EntityMaskSnapshot[];
  influenceFields?: InfluenceField[];
  accuracyLabel?: string;
}

export interface HistoricalCity {
  id: string;
  name: string;
  lat: number;
  lon: number;
  startYear: number;
  endYear?: number;
  importance: 1 | 2 | 3 | 4 | 5;
  chapterIds: string[];
  /** Year from which the city reads as a major industrial/modern centre. */
  modernFrom?: number;
}

export interface GeoPoint {
  lat: number;
  lon: number;
}

export interface HistoricalRoute {
  id: string;
  name: string;
  startYear: number;
  endYear: number;
  category: RouteCategory;
  points: GeoPoint[];
  summary: string;
  intensity: number;
  accuracyLabel?: string;
  /** 0 hugs the surface, 1 arcs high above it. Defaults by category. */
  arcHeight?: number;
}

export interface CameraBeat {
  lat: number;
  lon: number;
  distance: number;
  durationMs: number;
  holdMs: number;
  /** Year the timeline should reach by the end of this beat. */
  year?: number;
  /** Optional short caption revealed while the beat holds. */
  caption?: string;
}

export interface GuidedChapter {
  id: string;
  order: number;
  title: string;
  startYear: number;
  endYear: number;
  narration: string;
  focusEventIds: string[];
  cameraBeats: CameraBeat[];
  /** Mode the chapter emphasises; drives which layers dominate. */
  mode?: HistoricalMode;
}

/** An expanding diffusion front — religions, philosophies, technologies, networks. */
export interface IdeaDiffusion {
  id: string;
  name: string;
  lat: number;
  lon: number;
  startYear: number;
  /** Years taken to reach `maxRadiusKm`. */
  spreadYears: number;
  maxRadiusKm: number;
  endYear?: number;
  color: string;
  summary: string;
  accuracyLabel?: string;
}

export interface TimeSnapshot {
  year: number;
  label: string;
  description: string;
}

export interface AtlasMeta {
  title: string;
  tagline: string;
  timelineStart: number;
  timelineEnd: number;
  version: string;
  disclaimer: string;
}

export interface AtlasData {
  meta: AtlasMeta;
  chapters: GuidedChapter[];
  entities: HistoricalEntity[];
  cities: HistoricalCity[];
  events: HistoricalEvent[];
  routes: HistoricalRoute[];
  snapshots: TimeSnapshot[];
  ideas: IdeaDiffusion[];
}

export type SelectionKind = 'event' | 'city' | 'entity' | 'route';

export interface Selection {
  kind: SelectionKind;
  id: string;
}
