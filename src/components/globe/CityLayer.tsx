import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import {
  AdditiveBlending,
  Color,
  InstancedBufferAttribute,
  InstancedMesh,
  Matrix4,
  Object3D,
  PlaneGeometry,
  ShaderMaterial,
  Vector3,
} from 'three';
import { SPLIT_FRAG, SPLIT_PARS_FRAG, SPLIT_PARS_VERT, splitPlane } from '../../systems/globe/shaderChunks';
import { latLonToVec3 } from '../../systems/geo/sphere';
import { CITY_COLOR, CITY_MODERN_COLOR, phaseFromId } from '../../systems/globe/markerStyle';
import { labelBus, type LabelEntry } from '../../systems/globe/labelBus';
import { cityScale, MAX_LABELLED_CITIES, visibleCities } from '../../systems/selectors';
import { smoothstep } from '../../systems/territory/equirectPainter';
import type { HistoricalCity, HistoricalMode, Selection } from '../../types/history';

const CITY_RADIUS = 1.012;

const vertexShader = /* glsl */ `
${SPLIT_PARS_VERT}
attribute float aAlpha;
attribute float aPhase;
attribute vec3 aColor;
varying float vAlpha;
varying float vPhase;
varying vec3 vColor;
varying vec2 vUv;

void main() {
  vUv = uv;
  vAlpha = aAlpha;
  vPhase = aPhase;
  vColor = aColor;
  #ifdef USE_INSTANCING
    vWorldPos = (modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
    vec4 worldPos = modelMatrix * instanceMatrix * vec4(position, 1.0);
  #else
    vWorldPos = (modelMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
    vec4 worldPos = modelMatrix * vec4(position, 1.0);
  #endif
  gl_Position = projectionMatrix * viewMatrix * worldPos;
}
`;

const fragmentShader = /* glsl */ `
${SPLIT_PARS_FRAG}
uniform float uTime;
varying float vAlpha;
varying float vPhase;
varying vec3 vColor;
varying vec2 vUv;

void main() {
  ${SPLIT_FRAG}
  if (vAlpha < 0.004) discard;
  vec2 p = (vUv - 0.5) * 2.0;
  float d = length(p);
  if (d > 1.0) discard;

  float breathe = 0.9 + 0.1 * sin(uTime * 0.7 + vPhase * 6.2831);
  float core = exp(-pow(d * 4.6, 2.0));
  float halo = exp(-pow(d * 1.7, 2.0)) * 0.34;
  float a = (core + halo) * vAlpha * breathe;
  if (a < 0.004) discard;
  gl_FragColor = vec4(vColor * (core * 1.1 + halo * 0.8), a);
}
`;

interface CityLayerProps {
  cities: HistoricalCity[];
  mode: HistoricalMode;
  getYear: () => number;
  splitSign: number;
  selection: Selection | null;
  hovered: Selection | null;
  showLabels: boolean;
  publishLabels: boolean;
  onSelect: (selection: Selection) => void;
  onHover: (selection: Selection | null) => void;
  maxInstances?: number;
}

export function CityLayer({
  cities,
  mode,
  getYear,
  splitSign,
  selection,
  hovered,
  showLabels,
  publishLabels,
  onSelect,
  onHover,
  maxInstances = 120,
}: CityLayerProps) {
  const meshRef = useRef<InstancedMesh>(null);
  const idsRef = useRef<string[]>([]);
  const { camera, size } = useThree();

  const geometry = useMemo(() => {
    const geo = new PlaneGeometry(1, 1);
    geo.setAttribute('aAlpha', new InstancedBufferAttribute(new Float32Array(maxInstances), 1));
    geo.setAttribute('aPhase', new InstancedBufferAttribute(new Float32Array(maxInstances), 1));
    geo.setAttribute('aColor', new InstancedBufferAttribute(new Float32Array(maxInstances * 3), 3));
    return geo;
  }, [maxInstances]);

  const material = useMemo(
    () =>
      new ShaderMaterial({
        vertexShader,
        fragmentShader,
        uniforms: {
          uTime: { value: 0 },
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

  const scratch = useMemo(
    () => ({
      dummy: new Object3D(),
      position: new Vector3(),
      color: new Color(),
      projected: new Vector3(),
      matrix: new Matrix4(),
    }),
    [],
  );

  useFrame((_, delta) => {
    const mesh = meshRef.current;
    if (!mesh) return;
    material.uniforms.uTime.value += delta;
    material.uniforms.uSplitSign.value = splitSign;

    const year = getYear();
    const scored = visibleCities(cities, year, mode);
    const alphaAttr = geometry.getAttribute('aAlpha') as InstancedBufferAttribute;
    const phaseAttr = geometry.getAttribute('aPhase') as InstancedBufferAttribute;
    const colorAttr = geometry.getAttribute('aColor') as InstancedBufferAttribute;
    const ids: string[] = [];
    const labels: LabelEntry[] = [];

    const camPos = camera.position;
    const camDistance = camPos.length();
    // Markers grow with camera distance so their screen size stays stable.
    const zoom = Math.max(0.55, Math.min(2.2, camDistance / 3.2));
    // A point at radius r is above the globe's horizon when the cosine of its
    // angle from the camera exceeds 1 / (r * cameraDistance).
    const horizon = 1 / (CITY_RADIUS * camDistance);

    let index = 0;
    for (const { item, presence, score } of scored) {
      if (index >= maxInstances) break;
      const { position, dummy, color } = scratch;
      latLonToVec3(item.lat, item.lon, CITY_RADIUS, position);

      const cosAngle = position.dot(camPos) / (CITY_RADIUS * camDistance);
      const visibility = smoothstep(horizon - 0.015, horizon + 0.07, cosAngle);
      if (visibility <= 0.01) continue;

      const isSelected = selection?.kind === 'city' && selection.id === item.id;
      const isHovered = hovered?.kind === 'city' && hovered.id === item.id;
      const scale = cityScale(item, year, mode) * 0.04 * zoom * (isSelected ? 1.8 : isHovered ? 1.3 : 1);

      dummy.position.copy(position);
      dummy.quaternion.copy(camera.quaternion);
      dummy.scale.setScalar(scale);
      dummy.updateMatrix();
      mesh.setMatrixAt(index, dummy.matrix);

      const modern = item.modernFrom === undefined ? 0 : smoothstep(item.modernFrom, item.modernFrom + 90, year);
      color.copy(CITY_COLOR).lerp(CITY_MODERN_COLOR, modern * 0.6);
      colorAttr.setXYZ(index, color.r, color.g, color.b);
      alphaAttr.setX(index, presence * visibility * (isSelected ? 1.5 : isHovered ? 1.25 : 0.92));
      phaseAttr.setX(index, phaseFromId(item.id));
      ids.push(item.id);

      // In compare mode each half labels only its own hemisphere, so a city
      // that existed in 1500 can never caption the 2026 side of the seam.
      const ownSide = splitSign === 0 || position.dot(splitPlane.normal) * splitSign > 0;

      if (
        publishLabels &&
        showLabels &&
        ownSide &&
        (labels.length < MAX_LABELLED_CITIES || isSelected) &&
        (isSelected || isHovered || (score > 0.6 && item.importance >= 4))
      ) {
        scratch.projected.copy(position).project(camera);
        const x = (scratch.projected.x * 0.5 + 0.5) * size.width;
        const y = (-scratch.projected.y * 0.5 + 0.5) * size.height;
        // Cities are ranked before they are laid out, so the first label to
        // claim a patch of screen is always the more significant one.
        const collides = labels.some(
          (placed) => Math.abs(placed.x - x) < 108 && Math.abs(placed.y - y) < 16,
        );
        if (!collides || isSelected || isHovered) {
          labels.push({
            id: item.id,
            text: item.name,
            x,
            y,
            opacity: presence * visibility * (isSelected || isHovered ? 1 : 0.72),
            kind: 'city',
            emphasis: isSelected || isHovered,
          });
        }
      }

      index++;
    }

    mesh.count = index;
    idsRef.current = ids;
    mesh.instanceMatrix.needsUpdate = true;
    alphaAttr.needsUpdate = true;
    phaseAttr.needsUpdate = true;
    colorAttr.needsUpdate = true;
    if (publishLabels) labelBus.publish(`city:${splitSign}`, labels);
  });

  return (
    <instancedMesh
      ref={meshRef}
      args={[geometry, material, maxInstances]}
      frustumCulled={false}
      renderOrder={12}
      onPointerDown={(event) => {
        const id = idsRef.current[event.instanceId ?? -1];
        if (!id) return;
        event.stopPropagation();
        onSelect({ kind: 'city', id });
      }}
      onPointerMove={(event) => {
        const id = idsRef.current[event.instanceId ?? -1];
        if (!id) return;
        event.stopPropagation();
        onHover({ kind: 'city', id });
      }}
      onPointerOut={() => onHover(null)}
    />
  );
}
