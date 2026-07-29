import { BufferAttribute, BufferGeometry, Vector3 } from 'three';
import { feature, mesh } from 'topojson-client';
import type { GeometryCollection, Topology } from 'topojson-specification';
import type { Feature, FeatureCollection, MultiLineString, MultiPolygon, Polygon } from 'geojson';
import { ISO_NUMERIC_TO_ALPHA3, UNCODED_NAME_TO_ALPHA3 } from '../../data/isoNumericToAlpha3';
import { latLonToVec3, slerpSurface } from './sphere';

/** A closed ring of [lon, lat] pairs. */
export type Ring = number[][];

export interface WorldGeometry {
  /** alpha-3 -> every ring belonging to that country. */
  ringsByAlpha3: Map<string, Ring[]>;
  /** Every land ring, used to paint the base land mask. */
  landRings: Ring[];
  /** Coastlines projected onto the sphere as line-segment pairs. */
  coastline: BufferGeometry;
  /** Modern political borders, revealed only in recent eras. */
  borders: BufferGeometry;
}

interface CountryProperties {
  name?: string;
}

function collectRings(geometry: Polygon | MultiPolygon, into: Ring[]): void {
  if (geometry.type === 'Polygon') {
    for (const ring of geometry.coordinates) into.push(ring as Ring);
  } else {
    for (const poly of geometry.coordinates) {
      for (const ring of poly) into.push(ring as Ring);
    }
  }
}

/**
 * Converts a MultiLineString of lon/lat pairs into sphere-space line segments,
 * inserting great-circle points wherever a source segment is long enough that a
 * straight chord would visibly cut through the globe.
 */
function lineStringsToGeometry(lines: number[][][], radius: number, maxStepDeg = 1.5): BufferGeometry {
  const positions: number[] = [];
  const a = new Vector3();
  const b = new Vector3();
  const mid = new Vector3();
  const maxStep = (maxStepDeg * Math.PI) / 180;

  for (const line of lines) {
    for (let i = 0; i < line.length - 1; i++) {
      const [lon1, lat1] = line[i];
      const [lon2, lat2] = line[i + 1];
      latLonToVec3(lat1, lon1, 1, a);
      latLonToVec3(lat2, lon2, 1, b);
      const omega = Math.acos(Math.min(1, Math.max(-1, a.dot(b))));
      const steps = omega > maxStep ? Math.min(24, Math.ceil(omega / maxStep)) : 1;
      let prev = a.clone();
      for (let s = 1; s <= steps; s++) {
        slerpSurface(a, b, s / steps, mid);
        positions.push(
          prev.x * radius,
          prev.y * radius,
          prev.z * radius,
          mid.x * radius,
          mid.y * radius,
          mid.z * radius,
        );
        prev = prev.copy(mid);
      }
    }
  }

  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(positions), 3));
  return geometry;
}

export async function loadWorldGeometry(url: string, signal?: AbortSignal): Promise<WorldGeometry> {
  const response = await fetch(url, { signal });
  if (!response.ok) throw new Error(`Failed to load country topology (${response.status})`);
  const topology = (await response.json()) as Topology;

  const countriesObject = topology.objects.countries as GeometryCollection<CountryProperties>;
  const collection = feature(topology, countriesObject) as unknown as FeatureCollection<
    Polygon | MultiPolygon,
    CountryProperties
  >;

  const ringsByAlpha3 = new Map<string, Ring[]>();
  const landRings: Ring[] = [];

  for (const f of collection.features as Feature<Polygon | MultiPolygon, CountryProperties>[]) {
    if (!f.geometry) continue;
    const rings: Ring[] = [];
    collectRings(f.geometry, rings);
    landRings.push(...rings);

    const numericId = f.id === undefined || f.id === null ? '' : String(f.id).padStart(3, '0');
    const alpha3 =
      ISO_NUMERIC_TO_ALPHA3[numericId] ?? UNCODED_NAME_TO_ALPHA3[f.properties?.name ?? ''] ?? '';
    if (!alpha3) continue;
    const existing = ringsByAlpha3.get(alpha3);
    if (existing) existing.push(...rings);
    else ringsByAlpha3.set(alpha3, rings);
  }

  const landObject = (topology.objects.land ?? countriesObject) as GeometryCollection<CountryProperties>;
  const coastMesh = mesh(topology, landObject) as unknown as MultiLineString;
  const borderMesh = mesh(
    topology,
    countriesObject,
    (a, b) => a !== b,
  ) as unknown as MultiLineString;

  return {
    ringsByAlpha3,
    landRings,
    coastline: lineStringsToGeometry(coastMesh.coordinates, 1.0025),
    borders: lineStringsToGeometry(borderMesh.coordinates, 1.002, 2.5),
  };
}
