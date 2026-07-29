import { Vector3 } from 'three';
import type { GeoPoint } from '../../types/history';

export const GLOBE_RADIUS = 1;
export const EARTH_RADIUS_KM = 6371;

const DEG = Math.PI / 180;

/**
 * Sphere mapping that matches an equirectangular texture on three's default
 * SphereGeometry: longitude 0 faces +X, the north pole is +Y, and longitude
 * increases towards -Z. Every layer in the app uses this one function so the
 * painted textures, land outlines and markers cannot drift apart.
 */
export function latLonToVec3(lat: number, lon: number, radius = GLOBE_RADIUS, out = new Vector3()) {
  const phi = lat * DEG;
  const lambda = lon * DEG;
  const cosPhi = Math.cos(phi);
  return out.set(radius * cosPhi * Math.cos(lambda), radius * Math.sin(phi), -radius * cosPhi * Math.sin(lambda));
}

export function vec3ToLatLon(v: Vector3): { lat: number; lon: number } {
  const r = v.length() || 1;
  const lat = Math.asin(v.y / r) / DEG;
  const lon = Math.atan2(-v.z, v.x) / DEG;
  return { lat, lon };
}

/** Equirectangular pixel coordinates, shared by every canvas-painted layer. */
export function lonToPixelX(lon: number, width: number): number {
  return ((lon + 180) / 360) * width;
}

export function latToPixelY(lat: number, height: number): number {
  return ((90 - lat) / 180) * height;
}

export function angularDistance(a: GeoPoint, b: GeoPoint): number {
  const lat1 = a.lat * DEG;
  const lat2 = b.lat * DEG;
  const dLat = lat2 - lat1;
  const dLon = (b.lon - a.lon) * DEG;
  const h =
    Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) ** 2;
  return 2 * Math.asin(Math.min(1, Math.sqrt(h)));
}

export function distanceKm(a: GeoPoint, b: GeoPoint): number {
  return angularDistance(a, b) * EARTH_RADIUS_KM;
}

export function kmToRadians(km: number): number {
  return km / EARTH_RADIUS_KM;
}

/** Spherical interpolation between two surface points, as unit vectors. */
export function slerpSurface(a: Vector3, b: Vector3, t: number, out = new Vector3()): Vector3 {
  const dot = Math.min(1, Math.max(-1, a.dot(b)));
  const omega = Math.acos(dot);
  if (omega < 1e-6) return out.copy(a);
  const sinOmega = Math.sin(omega);
  const wa = Math.sin((1 - t) * omega) / sinOmega;
  const wb = Math.sin(t * omega) / sinOmega;
  return out.set(a.x * wa + b.x * wb, a.y * wa + b.y * wb, a.z * wa + b.z * wb);
}

/**
 * Builds a smooth 3D path along the surface through the supplied control points,
 * bowed away from the globe by `arcHeight`. Segment counts follow angular length
 * so short hops stay cheap and ocean crossings stay smooth.
 */
export function buildRoutePath(points: GeoPoint[], arcHeight = 0.14, surfaceOffset = 1.006): Vector3[] {
  if (points.length < 2) return [];
  const unit = points.map((p) => latLonToVec3(p.lat, p.lon, 1));
  const raw: Vector3[] = [];

  for (let i = 0; i < unit.length - 1; i++) {
    const a = unit[i];
    const b = unit[i + 1];
    const omega = Math.acos(Math.min(1, Math.max(-1, a.dot(b))));
    const steps = Math.max(6, Math.min(64, Math.ceil((omega / Math.PI) * 96)));
    for (let s = 0; s < steps; s++) {
      raw.push(slerpSurface(a, b, s / steps));
    }
  }
  raw.push(unit[unit.length - 1].clone());

  const n = raw.length;
  return raw.map((v, i) => {
    const s = n === 1 ? 0 : i / (n - 1);
    const lift = surfaceOffset + arcHeight * Math.sin(Math.PI * s);
    return v.multiplyScalar(lift);
  });
}

/** Cumulative normalised arc length, used to animate flow along a route. */
export function pathDistances(path: Vector3[]): Float32Array {
  const out = new Float32Array(path.length);
  let total = 0;
  for (let i = 1; i < path.length; i++) {
    total += path[i].distanceTo(path[i - 1]);
    out[i] = total;
  }
  if (total > 0) for (let i = 0; i < out.length; i++) out[i] /= total;
  return out;
}

/** Samples a path at normalised position `t` in [0, 1]. */
export function samplePath(path: Vector3[], distances: Float32Array, t: number, out = new Vector3()): Vector3 {
  if (path.length === 0) return out.set(0, 0, 0);
  if (path.length === 1) return out.copy(path[0]);
  const clamped = Math.min(0.999999, Math.max(0, t));
  let lo = 0;
  let hi = distances.length - 1;
  while (lo < hi - 1) {
    const mid = (lo + hi) >> 1;
    if (distances[mid] <= clamped) lo = mid;
    else hi = mid;
  }
  const span = distances[hi] - distances[lo] || 1;
  const local = (clamped - distances[lo]) / span;
  return out.copy(path[lo]).lerp(path[hi], local);
}
