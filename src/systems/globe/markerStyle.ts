import { Color } from 'three';
import type { HistoricalMode, VisualCue } from '../../types/history';

export const MODE_COLORS: Record<HistoricalMode, Color> = {
  civilisations: new Color('#d8b87a'),
  trade: new Color('#7fd4e0'),
  conflict: new Color('#e0796c'),
  ideas: new Color('#c3b0e4'),
  humanity: new Color('#f0c795'),
};

export const MODE_HEX: Record<HistoricalMode, string> = {
  civilisations: '#d8b87a',
  trade: '#7fd4e0',
  conflict: '#e0796c',
  ideas: '#c3b0e4',
  humanity: '#f0c795',
};

export const CITY_COLOR = new Color('#ffe9c4');
export const CITY_MODERN_COLOR = new Color('#e9f3ff');

export const CUE_INDEX: Record<VisualCue, number> = {
  pulse: 0,
  wave: 1,
  route: 2,
  glow: 3,
  fracture: 4,
};

export const ROUTE_COLORS = {
  trade: new Color('#7fd4e0'),
  migration: new Color('#e8b98d'),
  ideas: new Color('#c3b0e4'),
  conflict: new Color('#e0796c'),
  technology: new Color('#9fd8b8'),
} as const;

/**
 * A stable pseudo-random phase per id keeps pulses from beating in unison
 * without needing to store animation state anywhere.
 */
export function phaseFromId(id: string): number {
  let hash = 2166136261;
  for (let i = 0; i < id.length; i++) {
    hash ^= id.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return ((hash >>> 0) % 1000) / 1000;
}
