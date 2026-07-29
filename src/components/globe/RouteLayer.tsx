import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  Color,
  DoubleSide,
  Points,
  ShaderMaterial,
  Vector3,
} from 'three';
import { SPLIT_FRAG, SPLIT_PARS_FRAG, SPLIT_PARS_VERT, splitPlane } from '../../systems/globe/shaderChunks';
import { buildRoutePath, pathDistances, samplePath } from '../../systems/geo/sphere';
import { ROUTE_COLORS, phaseFromId } from '../../systems/globe/markerStyle';
import { routePresence, visibleRoutes } from '../../systems/selectors';
import { useCoarseYear } from '../../hooks/useYear';
import type { HistoricalMode, HistoricalRoute, Selection } from '../../types/history';

/* ----------------------------------------------------------------- ribbons */

const ribbonVertex = /* glsl */ `
${SPLIT_PARS_VERT}
attribute vec3 aTangent;
attribute float aSide;
attribute float aDist;
uniform float uWidth;
varying float vSide;
varying float vDist;
varying float vFacing;

void main() {
  vec3 world = (modelMatrix * vec4(position, 1.0)).xyz;
  vec3 toCamera = cameraPosition - world;
  float dist = length(toCamera);
  vec3 viewDir = toCamera / dist;
  vec3 tangent = normalize(mat3(modelMatrix) * aTangent);
  vec3 offset = normalize(cross(tangent, viewDir));

  // Width tracks camera distance so a route reads the same at every zoom.
  world += offset * aSide * uWidth * clamp(dist / 3.2, 0.45, 2.2);

  vWorldPos = world;
  vSide = aSide;
  vDist = aDist;
  vFacing = dot(normalize(position), viewDir);
  gl_Position = projectionMatrix * viewMatrix * vec4(world, 1.0);
}
`;

const ribbonFragment = /* glsl */ `
${SPLIT_PARS_FRAG}
uniform vec3 uColor;
uniform float uOpacity;
uniform float uTime;
uniform float uSpeed;
uniform float uRepeat;
varying float vSide;
varying float vDist;
varying float vFacing;

void main() {
  ${SPLIT_FRAG}
  float edge = 1.0 - abs(vSide);
  float body = smoothstep(0.0, 0.62, edge);
  float taper = smoothstep(0.0, 0.05, vDist) * (1.0 - smoothstep(0.95, 1.0, vDist));

  float flow = fract(vDist * uRepeat - uTime * uSpeed);
  float pulse = exp(-pow((flow - 0.5) / 0.17, 2.0));

  float a = body * taper * uOpacity * (0.34 + pulse * 0.85);
  if (a < 0.003) discard;
  gl_FragColor = vec4(uColor * (0.72 + pulse * 1.25), a);
}
`;

interface RibbonGeometry {
  geometry: BufferGeometry;
  path: Vector3[];
  distances: Float32Array;
}

function buildRibbon(route: HistoricalRoute): RibbonGeometry {
  const path = buildRoutePath(route.points, route.arcHeight ?? 0.14);
  const distances = pathDistances(path);
  const count = path.length;

  const positions = new Float32Array(count * 2 * 3);
  const tangents = new Float32Array(count * 2 * 3);
  const sides = new Float32Array(count * 2);
  const dists = new Float32Array(count * 2);
  const tangent = new Vector3();

  for (let i = 0; i < count; i++) {
    const prev = path[Math.max(0, i - 1)];
    const next = path[Math.min(count - 1, i + 1)];
    tangent.subVectors(next, prev);
    if (tangent.lengthSq() < 1e-12) tangent.set(0, 1, 0);
    tangent.normalize();

    for (let s = 0; s < 2; s++) {
      const index = i * 2 + s;
      positions[index * 3] = path[i].x;
      positions[index * 3 + 1] = path[i].y;
      positions[index * 3 + 2] = path[i].z;
      tangents[index * 3] = tangent.x;
      tangents[index * 3 + 1] = tangent.y;
      tangents[index * 3 + 2] = tangent.z;
      sides[index] = s === 0 ? -1 : 1;
      dists[index] = distances[i];
    }
  }

  const indices: number[] = [];
  for (let i = 0; i < count - 1; i++) {
    const a = i * 2;
    indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
  }

  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(positions, 3));
  geometry.setAttribute('aTangent', new BufferAttribute(tangents, 3));
  geometry.setAttribute('aSide', new BufferAttribute(sides, 1));
  geometry.setAttribute('aDist', new BufferAttribute(dists, 1));
  geometry.setIndex(indices);
  geometry.computeBoundingSphere();

  return { geometry, path, distances };
}

interface RouteRibbonProps {
  route: HistoricalRoute;
  ribbon: RibbonGeometry;
  getYear: () => number;
  splitSign: number;
  emphasis: number;
  /** How strongly the active lens weights this route category. */
  weight: number;
  onSelect: (selection: Selection) => void;
  onHover: (selection: Selection | null) => void;
}

function RouteRibbon({ route, ribbon, getYear, splitSign, emphasis, weight, onSelect, onHover }: RouteRibbonProps) {
  const material = useMemo(
    () =>
      new ShaderMaterial({
        vertexShader: ribbonVertex,
        fragmentShader: ribbonFragment,
        uniforms: {
          uColor: { value: ROUTE_COLORS[route.category].clone() },
          uOpacity: { value: 0 },
          uTime: { value: phaseFromId(route.id) * 40 },
          uSpeed: { value: 0.045 + route.intensity * 0.05 },
          uRepeat: { value: Math.max(1, Math.round(route.points.length * 0.75)) },
          uWidth: { value: 0.0055 },
          uSplitNormal: { value: splitPlane.normal },
          uSplitSign: { value: splitSign },
        },
        transparent: true,
        depthWrite: false,
        side: DoubleSide,
        blending: AdditiveBlending,
      }),
    [route, splitSign],
  );

  useEffect(() => () => material.dispose(), [material]);

  const opacity = useRef(0);

  useFrame((_, delta) => {
    material.uniforms.uTime.value += delta;
    material.uniforms.uSplitSign.value = splitSign;
    // The lens weight drives brightness as well as ranking, so a trade route
    // seen through the Conflict lens recedes instead of shouting.
    const target =
      routePresence(route, getYear()) * weight * (0.55 + route.intensity * 0.45) * (1 + emphasis * 1.4);
    opacity.current += (target - opacity.current) * Math.min(1, delta * 5);
    material.uniforms.uOpacity.value = opacity.current;
    material.uniforms.uWidth.value = 0.0052 + emphasis * 0.004;
  });

  return (
    <mesh
      geometry={ribbon.geometry}
      renderOrder={8}
      onPointerDown={(event) => {
        event.stopPropagation();
        onSelect({ kind: 'route', id: route.id });
      }}
      onPointerOver={(event) => {
        event.stopPropagation();
        onHover({ kind: 'route', id: route.id });
      }}
      onPointerOut={() => onHover(null)}
    >
      <primitive object={material} attach="material" />
    </mesh>
  );
}

/* --------------------------------------------------------------- particles */

const particleVertex = /* glsl */ `
${SPLIT_PARS_VERT}
attribute float aAlpha;
attribute float aSize;
attribute vec3 aColor;
varying float vAlpha;
varying vec3 vColor;

void main() {
  vAlpha = aAlpha;
  vColor = aColor;
  vec4 world = modelMatrix * vec4(position, 1.0);
  vWorldPos = world.xyz;
  vec4 mvPosition = viewMatrix * world;
  gl_PointSize = aSize * (260.0 / max(0.001, -mvPosition.z));
  gl_Position = projectionMatrix * mvPosition;
}
`;

const particleFragment = /* glsl */ `
${SPLIT_PARS_FRAG}
varying float vAlpha;
varying vec3 vColor;

void main() {
  ${SPLIT_FRAG}
  if (vAlpha < 0.004) discard;
  vec2 p = gl_PointCoord * 2.0 - 1.0;
  float d = dot(p, p);
  if (d > 1.0) discard;
  float core = exp(-d * 5.0);
  gl_FragColor = vec4(vColor * core * 1.6, core * vAlpha);
}
`;

interface RouteEntry {
  route: HistoricalRoute;
  ribbon: RibbonGeometry;
  weight: number;
}

interface RouteParticlesProps {
  entries: RouteEntry[];
  getYear: () => number;
  splitSign: number;
  perRoute: number;
}

function RouteParticles({ entries, getYear, splitSign, perRoute }: RouteParticlesProps) {
  const pointsRef = useRef<Points>(null);
  const capacity = Math.max(1, entries.length * perRoute);

  const geometry = useMemo(() => {
    const geo = new BufferGeometry();
    geo.setAttribute('position', new BufferAttribute(new Float32Array(capacity * 3), 3));
    geo.setAttribute('aAlpha', new BufferAttribute(new Float32Array(capacity), 1));
    geo.setAttribute('aSize', new BufferAttribute(new Float32Array(capacity), 1));
    geo.setAttribute('aColor', new BufferAttribute(new Float32Array(capacity * 3), 3));
    geo.setDrawRange(0, 0);
    geo.boundingSphere = null;
    return geo;
  }, [capacity]);

  const material = useMemo(
    () =>
      new ShaderMaterial({
        vertexShader: particleVertex,
        fragmentShader: particleFragment,
        uniforms: {
          uSplitNormal: { value: splitPlane.normal },
          uSplitSign: { value: splitSign },
        },
        transparent: true,
        depthWrite: false,
        blending: AdditiveBlending,
      }),
    [splitSign],
  );

  useEffect(
    () => () => {
      geometry.dispose();
      material.dispose();
    },
    [geometry, material],
  );

  const elapsed = useRef(0);
  const scratch = useMemo(() => ({ point: new Vector3(), color: new Color() }), []);

  useFrame((_, delta) => {
    const points = pointsRef.current;
    if (!points) return;
    elapsed.current += delta;
    material.uniforms.uSplitSign.value = splitSign;

    const year = getYear();
    const position = geometry.getAttribute('position') as BufferAttribute;
    const alpha = geometry.getAttribute('aAlpha') as BufferAttribute;
    const sizeAttr = geometry.getAttribute('aSize') as BufferAttribute;
    const colorAttr = geometry.getAttribute('aColor') as BufferAttribute;

    let index = 0;
    for (const { route, ribbon, weight } of entries) {
      const presence = routePresence(route, year) * weight;
      if (presence <= 0.03) continue;
      const color = scratch.color.copy(ROUTE_COLORS[route.category]);
      const speed = 0.026 + route.intensity * 0.03;
      const offset = phaseFromId(route.id);
      for (let i = 0; i < perRoute; i++) {
        if (index >= capacity) break;
        const t = (i / perRoute + offset + elapsed.current * speed) % 1;
        samplePath(ribbon.path, ribbon.distances, t, scratch.point);
        position.setXYZ(index, scratch.point.x, scratch.point.y, scratch.point.z);
        // Fade at both ends so particles emerge and dissolve instead of popping.
        const taper = Math.min(1, Math.min(t, 1 - t) * 14);
        alpha.setX(index, presence * taper * (0.4 + route.intensity * 0.6));
        sizeAttr.setX(index, 0.012 + route.intensity * 0.014);
        colorAttr.setXYZ(index, color.r, color.g, color.b);
        index++;
      }
    }

    geometry.setDrawRange(0, index);
    position.needsUpdate = true;
    alpha.needsUpdate = true;
    sizeAttr.needsUpdate = true;
    colorAttr.needsUpdate = true;
  });

  return (
    <points ref={pointsRef} frustumCulled={false} renderOrder={10} raycast={() => null}>
      <primitive object={geometry} attach="geometry" />
      <primitive object={material} attach="material" />
    </points>
  );
}

/* ------------------------------------------------------------------- layer */

interface RouteLayerProps {
  routes: HistoricalRoute[];
  mode: HistoricalMode;
  getYear: () => number;
  splitSign: number;
  selection: Selection | null;
  hovered: Selection | null;
  particlesPerRoute: number;
  maxRoutes: number;
  onSelect: (selection: Selection) => void;
  onHover: (selection: Selection | null) => void;
}

export function RouteLayer({
  routes,
  mode,
  getYear,
  splitSign,
  selection,
  hovered,
  particlesPerRoute,
  maxRoutes,
  onSelect,
  onHover,
}: RouteLayerProps) {
  const coarseYear = useCoarseYear(150);

  // Ribbon geometry is expensive to build and never changes, so every route is
  // meshed once and reused for the whole session.
  const ribbons = useMemo(() => {
    const map = new Map<string, RibbonGeometry>();
    for (const route of routes) map.set(route.id, buildRibbon(route));
    return map;
  }, [routes]);

  useEffect(
    () => () => {
      for (const ribbon of ribbons.values()) ribbon.geometry.dispose();
    },
    [ribbons],
  );

  const active = useMemo(() => {
    return visibleRoutes(routes, coarseYear, mode, maxRoutes)
      .map(({ item, weight }) => ({ route: item, ribbon: ribbons.get(item.id)!, weight }))
      .filter((entry) => entry.ribbon);
  }, [routes, coarseYear, mode, maxRoutes, ribbons]);

  return (
    <group>
      {active.map(({ route, ribbon, weight }) => (
        <RouteRibbon
          key={route.id}
          route={route}
          ribbon={ribbon}
          getYear={getYear}
          splitSign={splitSign}
          weight={weight}
          emphasis={
            selection?.kind === 'route' && selection.id === route.id
              ? 1
              : hovered?.kind === 'route' && hovered.id === route.id
                ? 0.5
                : 0
          }
          onSelect={onSelect}
          onHover={onHover}
        />
      ))}
      {particlesPerRoute > 0 && (
        <RouteParticles
          entries={active}
          getYear={getYear}
          splitSign={splitSign}
          perRoute={particlesPerRoute}
        />
      )}
    </group>
  );
}
