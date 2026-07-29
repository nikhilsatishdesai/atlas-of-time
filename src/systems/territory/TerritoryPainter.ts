import { CanvasTexture, LinearFilter, SRGBColorSpace } from 'three';
import type { HistoricalEntity, HistoricalMode } from '../../types/history';
import type { Ring, WorldGeometry } from '../geo/countries';
import { buildRingPath, fillWrapped, hexToRgb, paintInfluence, smoothstep } from './equirectPainter';

/** How strongly each mode leans on filled territory. */
const MODE_TERRITORY_WEIGHT: Record<HistoricalMode, number> = {
  civilisations: 1,
  conflict: 0.62,
  humanity: 0.26,
  trade: 0.3,
  ideas: 0.16,
};

export interface EntityPresence {
  entity: HistoricalEntity;
  /** 0..1 presence from the lifespan envelope alone. */
  life: number;
  /** 0..1 after mode weighting — what actually gets painted. */
  alpha: number;
}

/**
 * Returns how present an entity is at a given year. Formations fade in over the
 * early part of their span and recede over the late part rather than snapping on
 * and off, which is both prettier and closer to how these systems actually
 * consolidated and unravelled.
 */
export function entityPresence(entity: HistoricalEntity, year: number): number {
  const span = entity.endYear - entity.startYear;
  if (span <= 0) return 0;
  const ramp = Math.min(220, Math.max(25, span * 0.16));
  if (year < entity.startYear || year > entity.endYear + ramp * 0.4) return 0;
  const rise = smoothstep(entity.startYear, entity.startYear + ramp, year);
  const fall = 1 - smoothstep(entity.endYear - ramp * 0.5, entity.endYear + ramp * 0.4, year);
  return Math.min(1, rise * fall);
}

export function entityAlpha(entity: HistoricalEntity, year: number, mode: HistoricalMode): number {
  const life = entityPresence(entity, year);
  if (life <= 0) return 0;
  const tagged = entity.modeTags.includes(mode);
  return life * (tagged ? 1 : 0.3) * MODE_TERRITORY_WEIGHT[mode];
}

export function activeEntities(
  entities: HistoricalEntity[],
  year: number,
  mode: HistoricalMode,
): EntityPresence[] {
  const out: EntityPresence[] = [];
  for (const entity of entities) {
    const life = entityPresence(entity, year);
    if (life <= 0.004) continue;
    const alpha = entityAlpha(entity, year, mode);
    if (alpha <= 0.004) continue;
    out.push({ entity, life, alpha });
  }
  return out.sort((a, b) => b.alpha - a.alpha);
}

interface MaskDraw {
  codes: string[];
  weight: number;
}

/** Chooses the surrounding mask snapshots and how strongly each contributes. */
export function resolveMaskDraws(entity: HistoricalEntity, year: number): MaskDraw[] {
  const masks = entity.countryCodeMasks ?? [];
  if (masks.length === 0) return [];
  if (year <= masks[0].year) return [{ codes: masks[0].countryCodes, weight: masks[0].opacity ?? 1 }];
  for (let i = 0; i < masks.length - 1; i++) {
    const current = masks[i];
    const next = masks[i + 1];
    if (year >= current.year && year < next.year) {
      // A true crossfade: shared ground stays at full strength while territory
      // only in the earlier snapshot recedes and new ground fades in.
      const progress = smoothstep(current.year, next.year, year);
      return [
        { codes: current.countryCodes, weight: (current.opacity ?? 1) * (1 - progress) },
        { codes: next.countryCodes, weight: (next.opacity ?? 1) * progress },
      ];
    }
  }
  const last = masks[masks.length - 1];
  return [{ codes: last.countryCodes, weight: last.opacity ?? 1 }];
}

export class TerritoryPainter {
  readonly texture: CanvasTexture;
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private readonly scratch: HTMLCanvasElement;
  private readonly scratchCtx: CanvasRenderingContext2D;
  private readonly pathCache = new Map<string, Path2D>();
  private readonly width: number;
  private readonly height: number;
  private signature = '';
  private lastPaint = 0;

  constructor(
    private readonly world: WorldGeometry,
    width = 1024,
  ) {
    this.width = width;
    this.height = width / 2;
    this.canvas = document.createElement('canvas');
    this.canvas.width = this.width;
    this.canvas.height = this.height;
    this.ctx = this.canvas.getContext('2d')!;
    this.scratch = document.createElement('canvas');
    this.scratch.width = this.width;
    this.scratch.height = this.height;
    this.scratchCtx = this.scratch.getContext('2d')!;

    this.texture = new CanvasTexture(this.canvas);
    this.texture.colorSpace = SRGBColorSpace;
    this.texture.generateMipmaps = false;
    this.texture.minFilter = LinearFilter;
    this.texture.magFilter = LinearFilter;
  }

  private pathFor(codes: string[]): Path2D {
    const key = codes.join(',');
    const cached = this.pathCache.get(key);
    if (cached) return cached;
    const rings: Ring[] = [];
    for (const code of codes) {
      const countryRings = this.world.ringsByAlpha3.get(code);
      if (countryRings) rings.push(...countryRings);
    }
    const path = buildRingPath(rings, this.width, this.height);
    this.pathCache.set(key, path);
    return path;
  }

  /**
   * Repaints only when the visible composition has actually changed, quantised
   * so a slow drift through a single century does not trigger a redraw per frame.
   */
  update(
    entities: HistoricalEntity[],
    year: number,
    mode: HistoricalMode,
    nowMs: number,
    minIntervalMs = 70,
  ): void {
    const present = activeEntities(entities, year, mode);
    const signature = present
      .map((p) => `${p.entity.id}:${Math.round(p.alpha * 40)}:${Math.round(year / 12)}`)
      .join('|');
    if (signature === this.signature) return;
    if (nowMs - this.lastPaint < minIntervalMs) return;
    this.signature = signature;
    this.lastPaint = nowMs;
    this.paint(present, year);
  }

  private paint(present: EntityPresence[], year: number): void {
    const { scratchCtx: sc, width, height } = this;
    sc.setTransform(1, 0, 0, 1, 0, 0);
    sc.clearRect(0, 0, width, height);
    sc.globalCompositeOperation = 'lighter';

    for (const { entity, alpha, life } of present) {
      const rgb = hexToRgb(entity.palette[0] ?? '#9AA7B4');
      const fill = `rgb(${rgb[0]},${rgb[1]},${rgb[2]})`;

      for (const draw of resolveMaskDraws(entity, year)) {
        const weight = alpha * draw.weight;
        if (weight <= 0.004) continue;
        sc.globalAlpha = Math.min(0.72, weight * 0.72);
        sc.fillStyle = fill;
        fillWrapped(sc, this.pathFor(draw.codes), width);
      }

      for (const field of entity.influenceFields ?? []) {
        const gate =
          field.fromYear === undefined ? 1 : smoothstep(field.fromYear, field.fromYear + 160, year);
        const strength = alpha * (field.strength ?? 1) * gate * life;
        if (strength <= 0.004) continue;
        sc.globalAlpha = 1;
        paintInfluence(sc, field.lat, field.lon, field.radiusKm, rgb, strength * 0.46, width, height);
      }
    }

    sc.globalAlpha = 1;
    sc.globalCompositeOperation = 'source-over';

    const { ctx } = this;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, width, height);
    if ('filter' in ctx) ctx.filter = 'blur(2.5px)';
    ctx.drawImage(this.scratch, 0, 0);
    if ('filter' in ctx) ctx.filter = 'none';

    this.texture.needsUpdate = true;
  }

  /** Forces the next `update` call to repaint. */
  invalidate(): void {
    this.signature = '';
    this.lastPaint = 0;
  }

  dispose(): void {
    this.texture.dispose();
    this.pathCache.clear();
  }
}

/** One-off painter for the static land/ocean mask consumed by the Earth shader. */
export function buildLandMaskTexture(world: WorldGeometry, width = 2048): CanvasTexture {
  const height = width / 2;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#000000';
  ctx.fillRect(0, 0, width, height);
  ctx.fillStyle = '#ffffff';
  const path = buildRingPath(world.landRings, width, height);
  fillWrapped(ctx, path, width);

  const texture = new CanvasTexture(canvas);
  texture.generateMipmaps = true;
  texture.minFilter = LinearFilter;
  texture.magFilter = LinearFilter;
  return texture;
}
