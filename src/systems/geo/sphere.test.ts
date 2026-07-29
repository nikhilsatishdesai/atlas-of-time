import { describe, expect, it } from 'vitest';
import { Vector3 } from 'three';
import {
  buildRoutePath,
  distanceKm,
  latLonToVec3,
  latToPixelY,
  lonToPixelX,
  pathDistances,
  samplePath,
  vec3ToLatLon,
} from './sphere';

describe('sphere projection', () => {
  it('round-trips coordinates', () => {
    for (const [lat, lon] of [
      [0, 0],
      [51.51, -0.13],
      [-33.87, 151.21],
      [35.68, 139.69],
      [-8.96, 39.52],
      [89, 179],
    ]) {
      const { lat: outLat, lon: outLon } = vec3ToLatLon(latLonToVec3(lat, lon));
      expect(outLat).toBeCloseTo(lat, 6);
      expect(outLon).toBeCloseTo(lon, 6);
    }
  });

  it('puts the prime meridian on +X and the north pole on +Y', () => {
    expect(latLonToVec3(0, 0).x).toBeCloseTo(1, 6);
    expect(latLonToVec3(90, 0).y).toBeCloseTo(1, 6);
    expect(latLonToVec3(0, 90).z).toBeCloseTo(-1, 6);
  });

  it('agrees with the equirectangular pixel mapping', () => {
    expect(lonToPixelX(-180, 1000)).toBeCloseTo(0, 6);
    expect(lonToPixelX(0, 1000)).toBeCloseTo(500, 6);
    expect(lonToPixelX(180, 1000)).toBeCloseTo(1000, 6);
    expect(latToPixelY(90, 500)).toBeCloseTo(0, 6);
    expect(latToPixelY(-90, 500)).toBeCloseTo(500, 6);
  });

  it('measures great-circle distance', () => {
    // London to New York is a little under 5,600 km.
    const km = distanceKm({ lat: 51.51, lon: -0.13 }, { lat: 40.71, lon: -74.01 });
    expect(km).toBeGreaterThan(5400);
    expect(km).toBeLessThan(5700);
  });
});

describe('route paths', () => {
  const points = [
    { lat: 34.3, lon: 108.9 },
    { lat: 39.7, lon: 66.9 },
    { lat: 41.9, lon: 12.5 },
  ];

  it('densifies control points and lifts the path off the surface', () => {
    const path = buildRoutePath(points, 0.2);
    expect(path.length).toBeGreaterThan(points.length * 5);
    const radii = path.map((point) => point.length());
    expect(Math.min(...radii)).toBeGreaterThanOrEqual(1.0);
    expect(Math.max(...radii)).toBeGreaterThan(1.15);
    expect(Math.max(...radii)).toBeLessThan(1.21);
  });

  it('starts and ends on the supplied control points', () => {
    const path = buildRoutePath(points, 0);
    const start = vec3ToLatLon(path[0].clone().normalize());
    const end = vec3ToLatLon(path.at(-1)!.clone().normalize());
    expect(start.lat).toBeCloseTo(points[0].lat, 4);
    expect(end.lon).toBeCloseTo(points.at(-1)!.lon, 4);
  });

  it('returns nothing for a degenerate route', () => {
    expect(buildRoutePath([{ lat: 0, lon: 0 }])).toEqual([]);
  });

  it('samples monotonically along the path', () => {
    const path = buildRoutePath(points, 0.1);
    const distances = pathDistances(path);
    expect(distances[0]).toBe(0);
    expect(distances.at(-1)).toBeCloseTo(1, 6);

    const out = new Vector3();
    const first = samplePath(path, distances, 0, out).clone();
    const middle = samplePath(path, distances, 0.5, out).clone();
    const last = samplePath(path, distances, 1, out).clone();
    expect(first.distanceTo(middle)).toBeGreaterThan(0.1);
    expect(middle.distanceTo(last)).toBeGreaterThan(0.1);
  });
});
