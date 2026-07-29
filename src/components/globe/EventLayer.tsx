import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import {
  AdditiveBlending,
  Color,
  InstancedBufferAttribute,
  InstancedMesh,
  Object3D,
  PlaneGeometry,
  ShaderMaterial,
  Vector3,
} from 'three';
import { SPLIT_FRAG, SPLIT_PARS_FRAG, SPLIT_PARS_VERT, splitPlane } from '../../systems/globe/shaderChunks';
import { latLonToVec3 } from '../../systems/geo/sphere';
import { CUE_INDEX, MODE_COLORS, phaseFromId } from '../../systems/globe/markerStyle';
import { labelBus, type LabelEntry } from '../../systems/globe/labelBus';
import { visibleEvents } from '../../systems/selectors';
import { smoothstep } from '../../systems/territory/equirectPainter';
import type { HistoricalEvent, HistoricalMode, Selection } from '../../types/history';

const EVENT_RADIUS = 1.018;

const vertexShader = /* glsl */ `
${SPLIT_PARS_VERT}
attribute float aAlpha;
attribute float aPhase;
attribute float aCue;
attribute float aState;
attribute vec3 aColor;
varying float vAlpha;
varying float vPhase;
varying float vCue;
varying float vState;
varying vec3 vColor;
varying vec2 vUv;

void main() {
  vUv = uv;
  vAlpha = aAlpha;
  vPhase = aPhase;
  vCue = aCue;
  vState = aState;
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

/**
 * One shader covers all five authored visual cues. Keeping them in a single
 * instanced draw means the marker budget can stay generous without adding draw
 * calls, and each cue reads differently enough that category is never carried by
 * colour alone.
 */
const fragmentShader = /* glsl */ `
${SPLIT_PARS_FRAG}
uniform float uTime;
varying float vAlpha;
varying float vPhase;
varying float vCue;
varying float vState;
varying vec3 vColor;
varying vec2 vUv;

float ring(float d, float r, float w) {
  return exp(-pow((d - r) / w, 2.0));
}

void main() {
  ${SPLIT_FRAG}
  if (vAlpha < 0.004) discard;
  vec2 p = (vUv - 0.5) * 2.0;
  float d = length(p);
  if (d > 1.0) discard;
  float angle = atan(p.y, p.x);

  float core = exp(-pow(d * 7.0, 2.0));
  float t = fract(uTime * 0.32 + vPhase);
  float value = core;

  if (vCue < 0.5) {
    // pulse — a single expanding pressure ring
    value += ring(d, 0.12 + t * 0.72, 0.055) * (1.0 - t) * 0.9;
  } else if (vCue < 1.5) {
    // wave — overlapping fronts, used for diffusion and upheaval
    float t2 = fract(t + 0.5);
    value += ring(d, 0.1 + t * 0.8, 0.05) * (1.0 - t) * 0.75;
    value += ring(d, 0.1 + t2 * 0.8, 0.05) * (1.0 - t2) * 0.55;
  } else if (vCue < 2.5) {
    // route — a slowly turning dashed collar
    float dash = 0.5 + 0.5 * sin(angle * 9.0 - uTime * 1.6);
    value += ring(d, 0.56, 0.05) * (0.35 + dash * 0.85);
  } else if (vCue < 3.5) {
    // glow — a steady presence rather than an event
    value = exp(-pow(d * 2.0, 2.0)) * (0.62 + 0.2 * sin(uTime * 0.9 + vPhase * 6.2831)) + core * 0.5;
  } else {
    // fracture — angular shards, reserved for rupture and mass violence
    float shard = pow(abs(sin(angle * 3.0 + vPhase * 6.2831)), 14.0);
    float band = smoothstep(0.12, 0.2, d) * (1.0 - smoothstep(0.55, 0.92, d));
    value += shard * band * (0.55 + 0.45 * (1.0 - t)) * 1.5;
    value += ring(d, 0.2 + t * 0.5, 0.035) * (1.0 - t) * 0.5;
  }

  // Selected / hovered marker gains a steady outer collar.
  value += ring(d, 0.86, 0.035) * vState;

  float a = clamp(value, 0.0, 2.0) * vAlpha;
  if (a < 0.004) discard;
  gl_FragColor = vec4(vColor * clamp(value * 1.35, 0.0, 2.4), min(a, 1.0));
}
`;

interface EventLayerProps {
  events: HistoricalEvent[];
  mode: HistoricalMode;
  getYear: () => number;
  splitSign: number;
  selection: Selection | null;
  hovered: Selection | null;
  publishLabels: boolean;
  showLabels: boolean;
  onSelect: (selection: Selection) => void;
  onHover: (selection: Selection | null) => void;
  onVisibleChange?: (ids: string[]) => void;
  maxInstances?: number;
}

export function EventLayer({
  events,
  mode,
  getYear,
  splitSign,
  selection,
  hovered,
  publishLabels,
  showLabels,
  onSelect,
  onHover,
  onVisibleChange,
  maxInstances = 18,
}: EventLayerProps) {
  const meshRef = useRef<InstancedMesh>(null);
  const idsRef = useRef<string[]>([]);
  const lastSignature = useRef('');
  const { camera, size } = useThree();

  const geometry = useMemo(() => {
    const geo = new PlaneGeometry(1, 1);
    geo.setAttribute('aAlpha', new InstancedBufferAttribute(new Float32Array(maxInstances), 1));
    geo.setAttribute('aPhase', new InstancedBufferAttribute(new Float32Array(maxInstances), 1));
    geo.setAttribute('aCue', new InstancedBufferAttribute(new Float32Array(maxInstances), 1));
    geo.setAttribute('aState', new InstancedBufferAttribute(new Float32Array(maxInstances), 1));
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
    () => ({ dummy: new Object3D(), position: new Vector3(), projected: new Vector3(), color: new Color() }),
    [],
  );

  useFrame((_, delta) => {
    const mesh = meshRef.current;
    if (!mesh) return;
    material.uniforms.uTime.value += delta;
    material.uniforms.uSplitSign.value = splitSign;

    const year = getYear();
    const scored = visibleEvents(events, year, mode, selection?.kind === 'event' ? selection.id : undefined, maxInstances);
    const alphaAttr = geometry.getAttribute('aAlpha') as InstancedBufferAttribute;
    const phaseAttr = geometry.getAttribute('aPhase') as InstancedBufferAttribute;
    const cueAttr = geometry.getAttribute('aCue') as InstancedBufferAttribute;
    const stateAttr = geometry.getAttribute('aState') as InstancedBufferAttribute;
    const colorAttr = geometry.getAttribute('aColor') as InstancedBufferAttribute;

    const camPos = camera.position;
    const camDistance = camPos.length();
    const zoom = Math.max(0.55, Math.min(2.2, camDistance / 3.2));
    const horizon = 1 / (EVENT_RADIUS * camDistance);

    const ids: string[] = [];
    const labels: LabelEntry[] = [];
    let index = 0;

    for (const { item, presence } of scored) {
      const { position, dummy, color } = scratch;
      latLonToVec3(item.lat, item.lon, EVENT_RADIUS, position);
      const cosAngle = position.dot(camPos) / (EVENT_RADIUS * camDistance);
      const visibility = smoothstep(horizon - 0.015, horizon + 0.07, cosAngle);
      if (visibility <= 0.01) continue;

      const isSelected = selection?.kind === 'event' && selection.id === item.id;
      const isHovered = hovered?.kind === 'event' && hovered.id === item.id;
      const emphasis = isSelected ? 1 : isHovered ? 0.55 : 0;

      dummy.position.copy(position);
      dummy.quaternion.copy(camera.quaternion);
      dummy.scale.setScalar(0.115 * zoom * (isSelected ? 1.45 : isHovered ? 1.18 : 1));
      dummy.updateMatrix();
      mesh.setMatrixAt(index, dummy.matrix);

      color.copy(MODE_COLORS[item.category]);
      colorAttr.setXYZ(index, color.r, color.g, color.b);
      alphaAttr.setX(index, presence * visibility * (isSelected ? 1 : isHovered ? 0.92 : 0.78));
      phaseAttr.setX(index, phaseFromId(item.id));
      cueAttr.setX(index, CUE_INDEX[item.visualCue]);
      stateAttr.setX(index, emphasis);
      ids.push(item.id);

      const ownSide = splitSign === 0 || position.dot(splitPlane.normal) * splitSign > 0;
      if (publishLabels && showLabels && ownSide && (isSelected || isHovered)) {
        scratch.projected.copy(position).project(camera);
        labels.push({
          id: item.id,
          text: item.title,
          x: (scratch.projected.x * 0.5 + 0.5) * size.width,
          y: (-scratch.projected.y * 0.5 + 0.5) * size.height,
          opacity: visibility,
          kind: 'event',
          emphasis: true,
        });
      }

      index++;
    }

    mesh.count = index;
    idsRef.current = ids;
    mesh.instanceMatrix.needsUpdate = true;
    alphaAttr.needsUpdate = true;
    phaseAttr.needsUpdate = true;
    cueAttr.needsUpdate = true;
    stateAttr.needsUpdate = true;
    colorAttr.needsUpdate = true;
    if (publishLabels) labelBus.publish(`event:${splitSign}`, labels);

    if (onVisibleChange) {
      const signature = scored.map((s) => s.item.id).join('|');
      if (signature !== lastSignature.current) {
        lastSignature.current = signature;
        onVisibleChange(scored.map((s) => s.item.id));
      }
    }
  });

  return (
    <instancedMesh
      ref={meshRef}
      args={[geometry, material, maxInstances]}
      frustumCulled={false}
      renderOrder={14}
      onPointerDown={(event) => {
        const id = idsRef.current[event.instanceId ?? -1];
        if (!id) return;
        event.stopPropagation();
        onSelect({ kind: 'event', id });
      }}
      onPointerMove={(event) => {
        const id = idsRef.current[event.instanceId ?? -1];
        if (!id) return;
        event.stopPropagation();
        onHover({ kind: 'event', id });
      }}
      onPointerOut={() => onHover(null)}
    />
  );
}
