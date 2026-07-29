import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { AdditiveBlending, BackSide, Color, ShaderMaterial, type Texture } from 'three';
import { NOISE_GLSL } from '../../systems/globe/shaderChunks';
import { sunDirection } from '../../systems/globe/lighting';
import { smoothstep } from '../../systems/territory/equirectPainter';

const vertexShader = /* glsl */ `
varying vec2 vUv;
varying vec3 vNormalW;
varying vec3 vViewDir;

void main() {
  vUv = uv;
  vec4 worldPos = modelMatrix * vec4(position, 1.0);
  vNormalW = normalize(mat3(modelMatrix) * normal);
  vViewDir = normalize(cameraPosition - worldPos.xyz);
  gl_Position = projectionMatrix * viewMatrix * worldPos;
}
`;

const fragmentShader = /* glsl */ `
uniform sampler2D uLandMask;
uniform vec3 uSunDir;
uniform vec3 uOcean;
uniform vec3 uOceanDeep;
uniform vec3 uLand;
uniform vec3 uLandWarm;
uniform vec3 uNightGlow;
uniform float uNightLights;
uniform float uTime;

varying vec2 vUv;
varying vec3 vNormalW;
varying vec3 vViewDir;

${NOISE_GLSL}

void main() {
  float raw = texture2D(uLandMask, vUv).r;
  float land = smoothstep(0.34, 0.62, raw);

  // Large-scale relief and a fine grain keep the surface from reading as flat
  // vinyl without pretending to be satellite terrain.
  float relief = fbm(vUv * vec2(26.0, 13.0));
  float grain = vnoise(vUv * vec2(720.0, 360.0));

  vec3 oceanCol = mix(uOceanDeep, uOcean, 0.35 + 0.65 * fbm(vUv * vec2(9.0, 4.5)));
  vec3 landCol = mix(uLand, uLandWarm, relief * 0.85);
  landCol *= 0.93 + grain * 0.14;

  vec3 base = mix(oceanCol, landCol, land);

  vec3 N = normalize(vNormalW);
  vec3 V = normalize(vViewDir);
  float d = dot(N, uSunDir);
  float day = smoothstep(-0.22, 0.42, d);

  vec3 col = base * mix(0.13, 1.0, day);

  // Warm scatter along the terminator, kept narrow so it reads as an edge
  // rather than a wash across the lit hemisphere.
  float terminator = exp(-pow(d * 13.0, 2.0));
  col += vec3(0.24, 0.14, 0.07) * terminator * 0.42;

  // Night side: land picks up an inhabited glow that grows with the industrial era.
  float night = 1.0 - day;
  float settlement = smoothstep(0.25, 0.9, fbm(vUv * vec2(52.0, 26.0)));
  col += uNightGlow * land * night * uNightLights * (0.18 + settlement * 0.9);

  // Restrained ocean sheen — tight enough to read as a glint, not a haze.
  vec3 R = reflect(-uSunDir, N);
  float sheen = pow(max(dot(R, V), 0.0), 900.0) * (1.0 - land) * day;
  col += vec3(0.26, 0.36, 0.42) * sheen * 0.16;

  // Rim.
  float fresnel = pow(1.0 - max(dot(N, V), 0.0), 3.6);
  col += vec3(0.09, 0.21, 0.29) * fresnel * (0.30 + day * 0.5);

  gl_FragColor = vec4(col, 1.0);
  #include <colorspace_fragment>
}
`;

const atmosphereVertex = /* glsl */ `
varying vec3 vNormalW;
varying vec3 vViewDir;
void main() {
  vec4 worldPos = modelMatrix * vec4(position, 1.0);
  vNormalW = normalize(mat3(modelMatrix) * normal);
  vViewDir = normalize(cameraPosition - worldPos.xyz);
  gl_Position = projectionMatrix * viewMatrix * worldPos;
}
`;

const atmosphereFragment = /* glsl */ `
uniform vec3 uColor;
uniform vec3 uSunDir;
uniform float uIntensity;
varying vec3 vNormalW;
varying vec3 vViewDir;

void main() {
  vec3 N = normalize(vNormalW);
  float rim = pow(1.0 - abs(dot(N, normalize(vViewDir))), 3.4);
  // The normal attribute stays outward-facing even on the back-side shell, so
  // the sunward limb is the one that should carry the glow.
  float lit = smoothstep(-0.45, 0.55, dot(N, uSunDir));
  float a = rim * uIntensity * (0.22 + lit * 0.95);
  gl_FragColor = vec4(uColor * a, a);
}
`;

interface EarthProps {
  landMask: Texture;
  segments: number;
  getYear: () => number;
}

export function Earth({ landMask, segments, getYear }: EarthProps) {
  const material = useMemo(
    () =>
      new ShaderMaterial({
        vertexShader,
        fragmentShader,
        uniforms: {
          uLandMask: { value: landMask },
          uSunDir: { value: sunDirection },
          uOcean: { value: new Color('#08202f') },
          uOceanDeep: { value: new Color('#050e17') },
          uLand: { value: new Color('#1b2a2c') },
          uLandWarm: { value: new Color('#28332f') },
          uNightGlow: { value: new Color('#f0d3a0') },
          uNightLights: { value: 0 },
          uTime: { value: 0 },
        },
      }),
    [landMask],
  );

  const atmosphere = useMemo(
    () =>
      new ShaderMaterial({
        vertexShader: atmosphereVertex,
        fragmentShader: atmosphereFragment,
        uniforms: {
          uColor: { value: new Color('#8fd0e6') },
          uSunDir: { value: sunDirection },
          uIntensity: { value: 0.85 },
        },
        transparent: true,
        blending: AdditiveBlending,
        side: BackSide,
        depthWrite: false,
      }),
    [],
  );

  const nightRef = useRef(0);

  useFrame((_, delta) => {
    const year = getYear();
    // City light on the night side is a story beat, not decoration: it stays
    // almost dark until fossil-fuelled electrification, then swells.
    const target = smoothstep(1830, 1990, year) * 0.85 + smoothstep(1990, 2026, year) * 0.15;
    nightRef.current += (target - nightRef.current) * Math.min(1, delta * 4);
    material.uniforms.uNightLights.value = nightRef.current;
    material.uniforms.uTime.value += delta;
  });

  return (
    <group>
      <mesh renderOrder={0}>
        <sphereGeometry args={[1, segments, segments / 2]} />
        <primitive object={material} attach="material" />
      </mesh>
      <mesh renderOrder={30} raycast={() => null}>
        <sphereGeometry args={[1.055, Math.max(48, segments / 2), Math.max(24, segments / 4)]} />
        <primitive object={atmosphere} attach="material" />
      </mesh>
    </group>
  );
}
