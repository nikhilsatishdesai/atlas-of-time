import { useEffect, useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import { AdditiveBlending, Color, ShaderMaterial, type Texture, Vector3, Vector4 } from 'three';
import { SPLIT_FRAG, SPLIT_PARS_FRAG, SPLIT_PARS_VERT, splitPlane } from '../../systems/globe/shaderChunks';

export const MAX_FIELDS = 8;

export interface SurfaceField {
  /** Unit vector of the field origin on the sphere. */
  origin: Vector3;
  /** Angular radius in radians. */
  radius: number;
  /** Angular half-width of the bright leading front. */
  front: number;
  strength: number;
  /** How solid the interior reads compared with the front. */
  fill: number;
  color: Color;
}

const vertexShader = /* glsl */ `
${SPLIT_PARS_VERT}
varying vec2 vUv;
varying vec3 vNormalW;
varying float vFacing;
void main() {
  vUv = uv;
  vec4 worldPos = modelMatrix * vec4(position, 1.0);
  vWorldPos = worldPos.xyz;
  vNormalW = normalize(worldPos.xyz);
  vFacing = dot(vNormalW, normalize(cameraPosition - worldPos.xyz));
  gl_Position = projectionMatrix * viewMatrix * worldPos;
}
`;

/**
 * Diffusion fronts and conflict pressure waves are drawn as geodesic annuli on a
 * shell around the globe. Because the distance term is `acos(dot(N, origin))`
 * they stay perfectly circular on the sphere at any size, which filled polygons
 * or sprites cannot manage near the poles or across the antimeridian.
 */
const fragmentShader = /* glsl */ `
${SPLIT_PARS_FRAG}
uniform vec3 uOrigins[${MAX_FIELDS}];
uniform vec3 uColors[${MAX_FIELDS}];
uniform vec4 uParams[${MAX_FIELDS}];
uniform sampler2D uLandMask;
uniform float uLandBias;
uniform float uIntensity;
varying vec2 vUv;
varying vec3 vNormalW;
varying float vFacing;

void main() {
  ${SPLIT_FRAG}
  vec3 N = normalize(vNormalW);
  vec3 acc = vec3(0.0);
  float alpha = 0.0;

  for (int i = 0; i < ${MAX_FIELDS}; i++) {
    vec4 p = uParams[i];
    if (p.z <= 0.002) continue;
    float ang = acos(clamp(dot(N, uOrigins[i]), -1.0, 1.0));
    float inside = 1.0 - smoothstep(p.x * 0.68, p.x, ang);
    float front = exp(-pow((ang - p.x) / max(p.y, 0.004), 2.0));
    float value = inside * p.w + front;
    acc += uColors[i] * value * p.z;
    alpha += value * p.z;
  }

  if (alpha < 0.004) discard;

  float land = smoothstep(0.34, 0.62, texture2D(uLandMask, vUv).r);
  float terrain = mix(uLandBias, 1.0, land);
  float limb = smoothstep(0.0, 0.24, vFacing);
  float a = clamp(alpha * terrain * limb * uIntensity, 0.0, 0.5);
  gl_FragColor = vec4(acc * terrain * limb * uIntensity, a);
}
`;

interface SurfaceFieldsProps {
  /** Fills the supplied slot buffer and returns how many slots are in use. */
  update: (slots: SurfaceField[]) => number;
  landMask: Texture;
  radius: number;
  splitSign: number;
  intensity?: number;
  landBias?: number;
}

export function SurfaceFields({
  update,
  landMask,
  radius,
  splitSign,
  intensity = 1,
  landBias = 0.35,
}: SurfaceFieldsProps) {
  // Slots are allocated once and mutated in place — a diffusion front changes
  // every frame and must not allocate.
  const slots = useMemo<SurfaceField[]>(
    () =>
      Array.from({ length: MAX_FIELDS }, () => ({
        origin: new Vector3(0, 1, 0),
        radius: 0,
        front: 0.02,
        strength: 0,
        fill: 0,
        color: new Color('#000000'),
      })),
    [],
  );

  const material = useMemo(() => {
    const origins = Array.from({ length: MAX_FIELDS }, () => new Vector3(0, 1, 0));
    const colors = Array.from({ length: MAX_FIELDS }, () => new Color('#000000'));
    const params = Array.from({ length: MAX_FIELDS }, () => new Vector4(0, 0.01, 0, 0));
    return new ShaderMaterial({
      vertexShader,
      fragmentShader,
      uniforms: {
        uOrigins: { value: origins },
        uColors: { value: colors },
        uParams: { value: params },
        uLandMask: { value: landMask },
        uLandBias: { value: landBias },
        uIntensity: { value: intensity },
        uSplitNormal: { value: splitPlane.normal },
        uSplitSign: { value: splitSign },
      },
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
    });
  }, [landMask, landBias, intensity, splitSign]);

  useEffect(() => () => material.dispose(), [material]);

  useFrame(() => {
    const used = update(slots);
    const origins = material.uniforms.uOrigins.value as Vector3[];
    const colors = material.uniforms.uColors.value as Color[];
    const params = material.uniforms.uParams.value as Vector4[];
    for (let i = 0; i < MAX_FIELDS; i++) {
      if (i >= used) {
        params[i].set(0, 0.01, 0, 0);
        continue;
      }
      const field = slots[i];
      origins[i].copy(field.origin);
      colors[i].copy(field.color);
      params[i].set(field.radius, field.front, field.strength, field.fill);
    }
    material.uniforms.uSplitSign.value = splitSign;
  });

  return (
    <mesh renderOrder={6} raycast={() => null}>
      <sphereGeometry args={[radius, 96, 48]} />
      <primitive object={material} attach="material" />
    </mesh>
  );
}
