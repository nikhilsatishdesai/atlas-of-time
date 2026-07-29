import type { QualityTier } from '../../state/atlasStore';
import { MAX_ROUTES } from '../selectors';

export interface QualitySettings {
  dpr: [number, number];
  segments: number;
  territoryTexture: number;
  stars: number;
  particlesPerRoute: number;
  maxRoutes: number;
  maxCities: number;
  antialias: boolean;
}

export const QUALITY_SETTINGS: Record<QualityTier, QualitySettings> = {
  high: {
    dpr: [1, 2],
    segments: 128,
    territoryTexture: 1024,
    stars: 520,
    particlesPerRoute: 24,
    maxRoutes: MAX_ROUTES,
    maxCities: 130,
    antialias: true,
  },
  balanced: {
    dpr: [1, 1.5],
    segments: 96,
    territoryTexture: 1024,
    stars: 320,
    particlesPerRoute: 15,
    maxRoutes: 10,
    maxCities: 100,
    antialias: true,
  },
  reduced: {
    dpr: [1, 1.25],
    segments: 64,
    territoryTexture: 512,
    stars: 140,
    particlesPerRoute: 0,
    maxRoutes: 7,
    maxCities: 70,
    antialias: false,
  },
};
