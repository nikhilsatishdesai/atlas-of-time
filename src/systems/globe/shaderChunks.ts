import { Vector3 } from 'three';

/**
 * Compare mode splits the globe with a world-space half-space test in every
 * custom material. This is the same per-fragment plane discard three performs
 * for `material.clippingPlanes`, but storing the plane in world space lets the
 * camera re-orient it each frame so the seam always reads as a vertical line
 * down the middle of the screen — and it works identically for the billboarded
 * markers, whose vertex positions are rewritten on the CPU.
 */
export const splitPlane = {
  normal: new Vector3(1, 0, 0),
};

export const SPLIT_PARS_FRAG = /* glsl */ `
uniform vec3 uSplitNormal;
uniform float uSplitSign;
varying vec3 vWorldPos;
`;

export const SPLIT_PARS_VERT = /* glsl */ `
varying vec3 vWorldPos;
`;

export const SPLIT_FRAG = /* glsl */ `
  if (uSplitSign != 0.0 && dot(normalize(vWorldPos), uSplitNormal) * uSplitSign < 0.0) discard;
`;

export const NOISE_GLSL = /* glsl */ `
float hash21(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float vnoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float a = hash21(i);
  float b = hash21(i + vec2(1.0, 0.0));
  float c = hash21(i + vec2(0.0, 1.0));
  float d = hash21(i + vec2(1.0, 1.0));
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}

float fbm(vec2 p) {
  float total = 0.0;
  float amplitude = 0.5;
  for (int i = 0; i < 4; i++) {
    total += vnoise(p) * amplitude;
    p *= 2.03;
    amplitude *= 0.5;
  }
  return total;
}
`;

export function splitUniforms() {
  return {
    uSplitNormal: { value: splitPlane.normal },
    uSplitSign: { value: 0 },
  };
}
