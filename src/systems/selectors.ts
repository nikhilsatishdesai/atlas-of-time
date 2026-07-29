import type {
  HistoricalCity,
  HistoricalEvent,
  HistoricalMode,
  HistoricalRoute,
  IdeaDiffusion,
  RouteCategory,
} from '../types/history';
import { smoothstep } from './territory/equirectPainter';

/** Density ceilings from the content rules — the globe must never become a dashboard. */
export const MAX_EVENT_MARKERS = 18;
export const MAX_LABELLED_CITIES = 8;
export const MAX_ROUTES = 12;
export const MAX_IDEA_FIELDS = 8;

export interface Scored<T> {
  item: T;
  presence: number;
  score: number;
}

/* ------------------------------------------------------------------ events */

export function eventPresence(event: HistoricalEvent, year: number): number {
  const start = event.year;
  const end = event.endYear ?? event.year;
  const span = Math.max(0, end - start);
  // Events linger either side of their date: a marker that blinks out the year
  // after it happens makes the globe feel empty in sparsely authored centuries.
  const lead = 80;
  const tail = Math.min(320, Math.max(140, span * 0.6 + 140));
  if (year < start - lead || year > end + tail) return 0;
  const rise = smoothstep(start - lead, start + Math.min(25, span * 0.2 + 6), year);
  const fall = 1 - smoothstep(end + tail * 0.4, end + tail, year);
  return Math.max(0, Math.min(1, rise * fall));
}

const EVENT_MODE_WEIGHT = 0.42;

export function visibleEvents(
  events: HistoricalEvent[],
  year: number,
  mode: HistoricalMode,
  keepId?: string,
  limit = MAX_EVENT_MARKERS,
): Scored<HistoricalEvent>[] {
  const scored: Scored<HistoricalEvent>[] = [];
  for (const item of events) {
    const presence = eventPresence(item, year);
    if (presence <= 0.01) continue;
    const modeMatch = item.category === mode ? 1 : EVENT_MODE_WEIGHT;
    scored.push({ item, presence, score: presence * modeMatch + (item.id === keepId ? 10 : 0) });
  }
  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, limit);
}

/* ------------------------------------------------------------------ cities */

export function cityPresence(city: HistoricalCity, year: number): number {
  const end = city.endYear ?? 2100;
  if (year < city.startYear - 40 || year > end + 160) return 0;
  const rise = smoothstep(city.startYear - 20, city.startYear + 90, year);
  const fall = city.endYear === undefined ? 1 : 1 - smoothstep(end, end + 160, year);
  return Math.max(0, Math.min(1, rise * fall));
}

const CITY_MODE_WEIGHT: Record<HistoricalMode, number> = {
  humanity: 1,
  trade: 0.86,
  civilisations: 0.72,
  ideas: 0.66,
  conflict: 0.56,
};

/** Modern-era growth: urban light swells as industrial and networked eras arrive. */
export function cityScale(city: HistoricalCity, year: number, mode: HistoricalMode): number {
  const base = 0.5 + city.importance * 0.18;
  const modern = city.modernFrom === undefined ? 0 : smoothstep(city.modernFrom, city.modernFrom + 80, year);
  const era = smoothstep(1750, 2000, year);
  const growth = 1 + modern * 0.4 + era * (mode === 'humanity' ? 0.34 : 0.18);
  return base * growth;
}

export function visibleCities(
  cities: HistoricalCity[],
  year: number,
  mode: HistoricalMode,
): Scored<HistoricalCity>[] {
  const weight = CITY_MODE_WEIGHT[mode];
  const out: Scored<HistoricalCity>[] = [];
  for (const item of cities) {
    const presence = cityPresence(item, year);
    if (presence <= 0.01) continue;
    // Ranking follows the same era growth the marker uses, so labels in 1900
    // pick out industrial megacities rather than the oldest entries in the file.
    out.push({ item, presence, score: presence * weight * cityScale(item, year, mode) });
  }
  return out.sort((a, b) => b.score - a.score);
}

/* ------------------------------------------------------------------ routes */

export function routePresence(route: HistoricalRoute, year: number): number {
  const ramp = Math.min(160, Math.max(20, (route.endYear - route.startYear) * 0.14));
  if (year < route.startYear - ramp * 0.4 || year > route.endYear + ramp) return 0;
  const rise = smoothstep(route.startYear - ramp * 0.4, route.startYear + ramp, year);
  const fall = 1 - smoothstep(route.endYear, route.endYear + ramp, year);
  return Math.max(0, Math.min(1, rise * fall));
}

const ROUTE_MODE_WEIGHT: Record<HistoricalMode, Record<RouteCategory, number>> = {
  trade: { trade: 1, technology: 0.72, migration: 0.5, ideas: 0.38, conflict: 0.2 },
  conflict: { conflict: 1, migration: 0.4, trade: 0.26, technology: 0.3, ideas: 0.18 },
  ideas: { ideas: 1, technology: 0.7, migration: 0.44, trade: 0.3, conflict: 0.16 },
  humanity: { migration: 1, technology: 0.62, trade: 0.52, conflict: 0.3, ideas: 0.36 },
  civilisations: { trade: 0.44, conflict: 0.42, migration: 0.36, technology: 0.34, ideas: 0.3 },
};

export interface ScoredRoute extends Scored<HistoricalRoute> {
  /** How much the active lens cares about this route category. */
  weight: number;
}

export function visibleRoutes(
  routes: HistoricalRoute[],
  year: number,
  mode: HistoricalMode,
  limit = MAX_ROUTES,
): ScoredRoute[] {
  const weights = ROUTE_MODE_WEIGHT[mode];
  const scored: ScoredRoute[] = [];
  for (const item of routes) {
    const presence = routePresence(item, year);
    if (presence <= 0.02) continue;
    const weight = weights[item.category];
    const score = presence * weight * (0.5 + item.intensity * 0.5);
    if (score <= 0.04) continue;
    scored.push({ item, presence, score, weight });
  }
  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, limit);
}

/* ------------------------------------------------------------------- ideas */

export interface IdeaPresence {
  idea: IdeaDiffusion;
  radiusKm: number;
  strength: number;
}

const IDEA_MODE_WEIGHT: Record<HistoricalMode, number> = {
  ideas: 1,
  humanity: 0.18,
  trade: 0.15,
  conflict: 0.08,
  civilisations: 0.07,
};

/** 1 while a diffusion is still travelling, falling away once it has saturated. */
export function ideaYouth(idea: IdeaDiffusion, year: number): number {
  const age = Math.max(0, year - idea.startYear);
  return 1 - Math.min(1, age / (idea.spreadYears * 2.2)) * 0.78;
}

export function ideaPresence(idea: IdeaDiffusion, year: number): IdeaPresence | null {
  if (year < idea.startYear) return null;
  const progress = Math.min(1, (year - idea.startYear) / idea.spreadYears);
  // Diffusion is fast at first and slows as it meets distance, sea and hostility.
  const eased = 1 - Math.pow(1 - progress, 2.1);
  const rise = smoothstep(idea.startYear, idea.startYear + idea.spreadYears * 0.06 + 12, year);
  const fall = idea.endYear === undefined ? 1 : 1 - smoothstep(idea.endYear, idea.endYear + 200, year);
  const strength = rise * fall;
  if (strength <= 0.01) return null;
  return { idea, radiusKm: Math.max(120, idea.maxRadiusKm * eased), strength };
}

export function visibleIdeas(
  ideas: IdeaDiffusion[],
  year: number,
  mode: HistoricalMode,
  limit = MAX_IDEA_FIELDS,
): IdeaPresence[] {
  const weight = IDEA_MODE_WEIGHT[mode];
  if (weight <= 0.001) return [];
  const out: IdeaPresence[] = [];
  for (const idea of ideas) {
    const presence = ideaPresence(idea, year);
    if (!presence) continue;
    out.push({ ...presence, strength: presence.strength * weight });
  }
  // Prefer the youngest fronts: an idea still spreading is more interesting to
  // look at than one that saturated a thousand years ago.
  out.sort((a, b) => {
    const ageA = year - a.idea.startYear;
    const ageB = year - b.idea.startYear;
    const activeA = a.strength * (1 - Math.min(1, ageA / (a.idea.spreadYears * 2.4)) * 0.55);
    const activeB = b.strength * (1 - Math.min(1, ageB / (b.idea.spreadYears * 2.4)) * 0.55);
    return activeB - activeA;
  });
  return out.slice(0, limit);
}
