import type { Ring } from '../geo/countries';
import { EARTH_RADIUS_KM, latToPixelY, lonToPixelX } from '../geo/sphere';

/**
 * Historical overlays are painted into an equirectangular canvas and sampled by
 * the globe shaders, rather than triangulated into sphere geometry. That keeps
 * territory crossfades, growth and influence gradients on the CPU-cheap side,
 * avoids z-fighting between overlapping empires entirely, and lets one texture
 * carry any number of shapes.
 */

/** Removes 180/-180 jumps so a ring can be drawn as one continuous path. */
function unwrapRing(ring: Ring): number[][] {
  if (ring.length === 0) return ring;
  const out: number[][] = new Array(ring.length);
  let offset = 0;
  let prevLon = ring[0][0];
  out[0] = [prevLon, ring[0][1]];
  for (let i = 1; i < ring.length; i++) {
    const lon = ring[i][0];
    const delta = lon + offset - prevLon;
    if (delta > 180) offset -= 360;
    else if (delta < -180) offset += 360;
    const unwrapped = lon + offset;
    out[i] = [unwrapped, ring[i][1]];
    prevLon = unwrapped;
  }
  return out;
}

export function buildRingPath(rings: Ring[], width: number, height: number): Path2D {
  const path = new Path2D();
  for (const ring of rings) {
    if (ring.length < 3) continue;
    const unwrapped = unwrapRing(ring);
    path.moveTo(lonToPixelX(unwrapped[0][0], width), latToPixelY(unwrapped[0][1], height));
    for (let i = 1; i < unwrapped.length; i++) {
      path.lineTo(lonToPixelX(unwrapped[i][0], width), latToPixelY(unwrapped[i][1], height));
    }
    path.closePath();
  }
  return path;
}

/** Fills a prepared path three times so shapes crossing the antimeridian wrap. */
export function fillWrapped(
  ctx: CanvasRenderingContext2D,
  path: Path2D,
  width: number,
): void {
  for (const dx of [-width, 0, width]) {
    ctx.save();
    ctx.translate(dx, 0);
    ctx.fill(path, 'nonzero');
    ctx.restore();
  }
}

export function strokeWrapped(
  ctx: CanvasRenderingContext2D,
  path: Path2D,
  width: number,
): void {
  for (const dx of [-width, 0, width]) {
    ctx.save();
    ctx.translate(dx, 0);
    ctx.stroke(path);
    ctx.restore();
  }
}

/**
 * Paints a soft radial presence. Longitudinal extent is stretched by 1/cos(lat)
 * so the blob stays roughly circular on the sphere instead of pinching at the
 * poles.
 */
export function paintInfluence(
  ctx: CanvasRenderingContext2D,
  lat: number,
  lon: number,
  radiusKm: number,
  rgb: [number, number, number],
  alpha: number,
  width: number,
  height: number,
): void {
  if (alpha <= 0.002) return;
  const ry = Math.max(2, (radiusKm / EARTH_RADIUS_KM) * (height / Math.PI));
  const stretch = Math.min(6, 1 / Math.max(0.18, Math.cos((lat * Math.PI) / 180)));
  const cx = lonToPixelX(lon, width);
  const cy = latToPixelY(lat, height);

  for (const dx of [-width, 0, width]) {
    ctx.save();
    ctx.translate(cx + dx, cy);
    ctx.scale(stretch, 1);
    const gradient = ctx.createRadialGradient(0, 0, 0, 0, 0, ry);
    const [r, g, b] = rgb;
    gradient.addColorStop(0, `rgba(${r},${g},${b},${alpha})`);
    gradient.addColorStop(0.45, `rgba(${r},${g},${b},${alpha * 0.62})`);
    gradient.addColorStop(0.78, `rgba(${r},${g},${b},${alpha * 0.22})`);
    gradient.addColorStop(1, `rgba(${r},${g},${b},0)`);
    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.arc(0, 0, ry, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

export function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean;
  const value = Number.parseInt(full, 16);
  if (!Number.isFinite(value)) return [154, 167, 180];
  return [(value >> 16) & 255, (value >> 8) & 255, value & 255];
}

export function smoothstep(edge0: number, edge1: number, x: number): number {
  if (edge1 === edge0) return x < edge0 ? 0 : 1;
  const t = Math.min(1, Math.max(0, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}
