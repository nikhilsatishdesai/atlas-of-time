import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { ShaderMaterial, Vector2 } from 'three';
import { NOISE_GLSL, SPLIT_FRAG, SPLIT_PARS_FRAG, SPLIT_PARS_VERT, splitPlane } from '../../systems/globe/shaderChunks';
import { sunDirection } from '../../systems/globe/lighting';
import { TerritoryPainter } from '../../systems/territory/TerritoryPainter';
import type { WorldGeometry } from '../../systems/geo/countries';
import type { HistoricalEntity, HistoricalMode } from '../../types/history';

const vertexShader = /* glsl */ `
${SPLIT_PARS_VERT}
varying vec2 vUv;
varying float vFacing;
varying vec3 vNormalW;
void main() {
  vUv = uv;
  vec4 worldPos = modelMatrix * vec4(position, 1.0);
  vWorldPos = worldPos.xyz;
  vNormalW = normalize(worldPos.xyz);
  vFacing = dot(vNormalW, normalize(cameraPosition - worldPos.xyz));
  gl_Position = projectionMatrix * viewMatrix * worldPos;
}
`;

const fragmentShader = /* glsl */ `
${SPLIT_PARS_FRAG}
uniform sampler2D uMap;
uniform vec2 uTexel;
uniform float uOpacity;
uniform float uTime;
uniform vec3 uSunDir;
varying vec2 vUv;
varying float vFacing;
varying vec3 vNormalW;

${NOISE_GLSL}

void main() {
  ${SPLIT_FRAG}
  vec4 texel = texture2D(uMap, vUv);
  float a = texel.a;
  if (a < 0.004) discard;

  // Un-premultiply: the painter composites with additive alpha.
  vec3 base = texel.rgb / max(a, 0.004);

  // Soft contour from the local alpha gradient gives every formation a rim
  // without any extra geometry.
  float ax = texture2D(uMap, vUv + vec2(uTexel.x, 0.0)).a - texture2D(uMap, vUv - vec2(uTexel.x, 0.0)).a;
  float ay = texture2D(uMap, vUv + vec2(0.0, uTexel.y)).a - texture2D(uMap, vUv - vec2(0.0, uTexel.y)).a;
  float edge = clamp(length(vec2(ax, ay)) * 3.2, 0.0, 1.0);

  float grain = 0.88 + 0.12 * vnoise(vUv * vec2(340.0, 170.0) + vec2(uTime * 0.01, 0.0));
  float limb = smoothstep(0.0, 0.26, vFacing);
  float day = mix(0.52, 1.0, smoothstep(-0.35, 0.45, dot(vNormalW, uSunDir)));

  // Capped well below opaque: overlays are an interpretation laid over the
  // world, and the coastline underneath has to stay readable through them.
  float alpha = min(a, 1.0) * uOpacity * limb * grain * day;
  alpha = min(alpha, 0.42) + edge * min(a, 1.0) * uOpacity * limb * 0.32;
  if (alpha < 0.004) discard;

  vec3 col = base * (1.0 + edge * 0.55);
  gl_FragColor = vec4(col, alpha);
}
`;

interface TerritoryLayerProps {
  world: WorldGeometry;
  entities: HistoricalEntity[];
  mode: HistoricalMode;
  getYear: () => number;
  splitSign: number;
  textureSize: number;
  opacity?: number;
}

export function TerritoryLayer({
  world,
  entities,
  mode,
  getYear,
  splitSign,
  textureSize,
  opacity = 1,
}: TerritoryLayerProps) {
  const painter = useMemo(() => new TerritoryPainter(world, textureSize), [world, textureSize]);

  useEffect(() => () => painter.dispose(), [painter]);
  useEffect(() => painter.invalidate(), [painter, mode]);

  const material = useMemo(
    () =>
      new ShaderMaterial({
        vertexShader,
        fragmentShader,
        uniforms: {
          uMap: { value: painter.texture },
          uTexel: { value: new Vector2(1 / textureSize, 2 / textureSize) },
          uOpacity: { value: opacity },
          uTime: { value: 0 },
          uSunDir: { value: sunDirection },
          uSplitNormal: { value: splitPlane.normal },
          uSplitSign: { value: splitSign },
        },
        transparent: true,
        depthWrite: false,
      }),
    [painter, textureSize, opacity, splitSign],
  );

  useEffect(() => () => material.dispose(), [material]);

  const modeRef = useRef(mode);
  modeRef.current = mode;

  useFrame((state, delta) => {
    material.uniforms.uTime.value += delta;
    material.uniforms.uSplitSign.value = splitSign;
    painter.update(entities, getYear(), modeRef.current, state.clock.elapsedTime * 1000);
  });

  return (
    <mesh renderOrder={4} raycast={() => null}>
      <sphereGeometry args={[1.0035, 128, 64]} />
      <primitive object={material} attach="material" />
    </mesh>
  );
}
