import { describe, expect, it } from 'vitest';
import { atlas } from '../data/atlas';
import {
  MAX_EVENT_MARKERS,
  MAX_ROUTES,
  cityPresence,
  eventPresence,
  ideaPresence,
  routePresence,
  visibleCities,
  visibleEvents,
  visibleIdeas,
  visibleRoutes,
} from './selectors';
import { activeEntities, entityAlpha, resolveMaskDraws } from './territory/TerritoryPainter';
import { HISTORICAL_MODES } from '../types/history';

const SAMPLE_YEARS = [-3200, -2500, -500, 117, 800, 1200, 1500, 1800, 1914, 1969, 2026];

describe('time filtering', () => {
  it('shows an event around its date and not centuries away', () => {
    const event = atlas.events.find((candidate) => candidate.id === 'roman-peak')!;
    expect(eventPresence(event, 117)).toBeGreaterThan(0.8);
    expect(eventPresence(event, -1000)).toBe(0);
    expect(eventPresence(event, 2000)).toBe(0);
  });

  it('keeps a spanning event visible across its span', () => {
    const event = atlas.events.find((candidate) => candidate.id === 'atlantic-slave-trade-peak')!;
    expect(eventPresence(event, 1790)).toBeGreaterThan(0.7);
    expect(eventPresence(event, 1805)).toBeGreaterThan(0.7);
  });

  it('never exceeds the authored density ceilings', () => {
    for (const year of SAMPLE_YEARS) {
      for (const mode of HISTORICAL_MODES) {
        expect(visibleEvents(atlas.events, year, mode).length).toBeLessThanOrEqual(
          MAX_EVENT_MARKERS,
        );
        expect(visibleRoutes(atlas.routes, year, mode).length).toBeLessThanOrEqual(MAX_ROUTES);
        expect(visibleIdeas(atlas.ideas, year, mode).length).toBeLessThanOrEqual(8);
      }
    }
  });

  it('always keeps the selected event on the globe', () => {
    const selected = 'uruk-urbanisation';
    const shown = visibleEvents(atlas.events, -3400, 'conflict', selected);
    expect(shown.map((entry) => entry.item.id)).toContain(selected);
  });

  it('brings a city in after its founding and retires the ones that ended', () => {
    const tenochtitlan = atlas.cities.find((city) => city.id === 'tenochtitlan')!;
    expect(cityPresence(tenochtitlan, 1200)).toBe(0);
    expect(cityPresence(tenochtitlan, 1500)).toBeGreaterThan(0.9);
    expect(cityPresence(tenochtitlan, 1900)).toBe(0);
  });

  it('opens and closes routes with their period', () => {
    const silk = atlas.routes.find((route) => route.id === 'silk-roads')!;
    expect(routePresence(silk, -500)).toBe(0);
    expect(routePresence(silk, 800)).toBeGreaterThan(0.9);
    expect(routePresence(silk, 1900)).toBe(0);
  });

  it('expands a diffusion front over time and never past its ceiling', () => {
    const islam = atlas.ideas.find((idea) => idea.id === 'islam')!;
    expect(ideaPresence(islam, 600)).toBeNull();
    const early = ideaPresence(islam, 700)!;
    const late = ideaPresence(islam, 1500)!;
    expect(late.radiusKm).toBeGreaterThan(early.radiusKm);
    expect(late.radiusKm).toBeLessThanOrEqual(islam.maxRadiusKm);
  });
});

describe('mode filtering', () => {
  it('changes which routes are emphasised', () => {
    const year = 1850;
    const trade = visibleRoutes(atlas.routes, year, 'trade').map((entry) => entry.item.id);
    const conflict = visibleRoutes(atlas.routes, year, 'conflict').map((entry) => entry.item.id);
    expect(trade[0]).not.toBe(conflict[0]);
  });

  it('weights routes differently per lens', () => {
    const migration = atlas.routes.find((route) => route.id === 'atlantic-slave-trade')!;
    const humanity = visibleRoutes([migration], 1700, 'humanity')[0];
    const civilisations = visibleRoutes([migration], 1700, 'civilisations')[0];
    expect(humanity.weight).toBeGreaterThan(civilisations.weight);
  });

  it('makes territory dominant in Civilisations and recessive in Ideas', () => {
    const rome = atlas.entities.find((entity) => entity.id === 'roman-world')!;
    expect(entityAlpha(rome, 117, 'civilisations')).toBeGreaterThan(
      entityAlpha(rome, 117, 'ideas') * 3,
    );
  });

  it('gives every lens something to show at every sampled year', () => {
    for (const year of SAMPLE_YEARS) {
      for (const mode of HISTORICAL_MODES) {
        const total =
          visibleEvents(atlas.events, year, mode).length +
          visibleCities(atlas.cities, year, mode).length +
          visibleRoutes(atlas.routes, year, mode).length +
          activeEntities(atlas.entities, year, mode).length;
        expect(total, `${mode} at ${year}`).toBeGreaterThan(0);
      }
    }
  });
});

describe('territory snapshots', () => {
  it('crossfades between the surrounding mask snapshots', () => {
    const ottoman = atlas.entities.find((entity) => entity.id === 'ottoman-empire')!;
    const draws = resolveMaskDraws(ottoman, 1600);
    expect(draws).toHaveLength(2);
    const total = draws.reduce((sum, draw) => sum + draw.weight, 0);
    expect(total).toBeGreaterThan(0.4);
    expect(total).toBeLessThanOrEqual(1.01);
  });

  it('clamps to the first and last snapshot outside the authored range', () => {
    const rome = atlas.entities.find((entity) => entity.id === 'roman-world')!;
    expect(resolveMaskDraws(rome, -400)).toHaveLength(1);
    expect(resolveMaskDraws(rome, 500)).toHaveLength(1);
  });

  it('fades formations in and out rather than snapping', () => {
    const mongols = atlas.entities.find((entity) => entity.id === 'mongol-empire')!;
    expect(entityAlpha(mongols, 1150, 'civilisations')).toBe(0);
    expect(entityAlpha(mongols, 1260, 'civilisations')).toBeGreaterThan(0.5);
    expect(entityAlpha(mongols, 1500, 'civilisations')).toBe(0);
  });
});
