import { atlas, chapterById, cityById, entityById, eventById, routeById } from '../data/atlas';
import { distanceKm } from './geo/sphere';
import { formatYear, formatYearRange } from './time/formatYear';
import type { HistoricalMode, Selection } from '../types/history';

export interface RelatedLink {
  selection: Selection;
  title: string;
  note: string;
}

export interface PanelModel {
  kind: Selection['kind'];
  id: string;
  title: string;
  dateLabel: string;
  region: string;
  summary: string;
  significance: string;
  accuracyLabel?: string;
  mode?: HistoricalMode;
  related: RelatedLink[];
  lat: number;
  lon: number;
}

const IMPORTANCE_LABEL: Record<number, string> = {
  1: 'a small settlement in this selection',
  2: 'a secondary centre in this selection',
  3: 'a regional centre',
  4: 'a major regional centre',
  5: 'one of the largest centres of its era',
};

/**
 * Normalises any selection into the single shape the context panel renders, so
 * the panel never has to branch on content type — and so screen-reader summaries
 * come from exactly the same text the sighted user sees.
 */
export function describeSelection(selection: Selection | null): PanelModel | null {
  if (!selection) return null;

  if (selection.kind === 'event') {
    const event = eventById.get(selection.id);
    if (!event) return null;
    const related: RelatedLink[] = [];
    for (const entityId of event.relatedEntityIds) {
      const entity = entityById.get(entityId);
      if (!entity) continue;
      related.push({
        selection: { kind: 'entity', id: entity.id },
        title: entity.name,
        note: formatYearRange(entity.startYear, entity.endYear),
      });
      if (related.length >= 2) break;
    }
    if (related.length < 2) {
      const route = atlas.routes.find(
        (candidate) => event.year >= candidate.startYear && event.year <= candidate.endYear,
      );
      if (route) {
        related.push({
          selection: { kind: 'route', id: route.id },
          title: route.name,
          note: 'Active network',
        });
      }
    }
    return {
      kind: 'event',
      id: event.id,
      title: event.title,
      dateLabel: formatYearRange(event.year, event.endYear),
      region: event.region,
      summary: event.summary,
      significance: event.significance,
      accuracyLabel: event.accuracyLabel,
      mode: event.category,
      related,
      lat: event.lat,
      lon: event.lon,
    };
  }

  if (selection.kind === 'city') {
    const city = cityById.get(selection.id);
    if (!city) return null;
    const chapters = city.chapterIds
      .map((id) => chapterById.get(id)?.title)
      .filter((title): title is string => Boolean(title));

    // Nearest authored event, weighted so a close-but-much-later event does not
    // outrank one that happened here.
    let nearest = atlas.events[0];
    let bestScore = Infinity;
    for (const event of atlas.events) {
      const score = distanceKm(city, event) + Math.abs(event.year - city.startYear) * 1.2;
      if (score < bestScore) {
        bestScore = score;
        nearest = event;
      }
    }

    const activeRange =
      city.endYear === undefined
        ? `From ${formatYear(city.startYear)}`
        : formatYearRange(city.startYear, city.endYear);

    return {
      kind: 'city',
      id: city.id,
      title: city.name,
      dateLabel: activeRange,
      region: `${Math.abs(city.lat).toFixed(1)}° ${city.lat >= 0 ? 'N' : 'S'}, ${Math.abs(city.lon).toFixed(1)}° ${city.lon >= 0 ? 'E' : 'W'}`,
      summary: `In this atlas ${city.name} is treated as ${IMPORTANCE_LABEL[city.importance]}. ${activeRange}.`,
      significance: chapters.length
        ? `It carries part of the story in ${chapters.join(' and ')}.`
        : 'It anchors the urban network of its region.',
      accuracyLabel: 'Curated historical overview',
      related: nearest
        ? [
            {
              selection: { kind: 'event', id: nearest.id },
              title: nearest.title,
              note: formatYearRange(nearest.year, nearest.endYear),
            },
          ]
        : [],
      lat: city.lat,
      lon: city.lon,
    };
  }

  if (selection.kind === 'entity') {
    const entity = entityById.get(selection.id);
    if (!entity) return null;
    const related = atlas.events
      .filter((event) => event.relatedEntityIds.includes(entity.id))
      .slice(0, 2)
      .map((event) => ({
        selection: { kind: 'event' as const, id: event.id },
        title: event.title,
        note: formatYearRange(event.year, event.endYear),
      }));
    return {
      kind: 'entity',
      id: entity.id,
      title: entity.name,
      dateLabel: formatYearRange(entity.startYear, entity.endYear),
      region: entity.region,
      summary: entity.summary,
      significance:
        'Overlays for this formation are stylised. They indicate approximate reach and influence, not surveyed borders.',
      accuracyLabel: entity.accuracyLabel,
      mode: entity.modeTags[0],
      related,
      lat: entity.anchorLat,
      lon: entity.anchorLon,
    };
  }

  const route = routeById.get(selection.id);
  if (!route) return null;
  const midpoint = route.points[Math.floor(route.points.length / 2)];
  const related = atlas.events
    .filter((event) => event.year >= route.startYear && event.year <= route.endYear)
    .sort((a, b) => distanceKm(midpoint, a) - distanceKm(midpoint, b))
    .slice(0, 2)
    .map((event) => ({
      selection: { kind: 'event' as const, id: event.id },
      title: event.title,
      note: formatYearRange(event.year, event.endYear),
    }));

  return {
    kind: 'route',
    id: route.id,
    title: route.name,
    dateLabel: formatYearRange(route.startYear, route.endYear),
    region: `${route.category.charAt(0).toUpperCase()}${route.category.slice(1)} network`,
    summary: route.summary,
    significance:
      'Routes here are drawn as single strands for legibility. In practice these were shifting bundles of paths, ports and intermediaries.',
    accuracyLabel: route.accuracyLabel,
    related,
    lat: midpoint.lat,
    lon: midpoint.lon,
  };
}

/** Flat sentence used for the live region announcement. */
export function announcementFor(model: PanelModel | null): string {
  if (!model) return 'Selection cleared.';
  return `${model.title}. ${model.dateLabel}. ${model.region}. ${model.summary} ${model.significance}`;
}
