import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { AdditiveBlending, BufferGeometry, Color, ShaderMaterial } from 'three';
import { SPLIT_FRAG, SPLIT_PARS_FRAG, SPLIT_PARS_VERT, splitPlane } from '../../systems/globe/shaderChunks';
import { smoothstep } from '../../systems/territory/equirectPainter';

const vertexShader = /* glsl */ `
${SPLIT_PARS_VERT}
varying float vFacing;
void main() {
  vec4 worldPos = modelMatrix * vec4(position, 1.0);
  vWorldPos = worldPos.xyz;
  vec3 N = normalize(worldPos.xyz);
  vFacing = dot(N, normalize(cameraPosition - worldPos.xyz));
  gl_Position = projectionMatrix * viewMatrix * worldPos;
}
`;

const fragmentShader = /* glsl */ `
${SPLIT_PARS_FRAG}
uniform vec3 uColor;
uniform float uOpacity;
varying float vFacing;

void main() {
  ${SPLIT_FRAG}
  // Fade towards the silhouette so the globe never reads as a wireframe ball.
  float limb = smoothstep(0.03, 0.34, vFacing);
  float alpha = uOpacity * limb;
  if (alpha < 0.004) discard;
  gl_FragColor = vec4(uColor, alpha);
}
`;

interface LandOutlinesProps {
  coastline: BufferGeometry;
  borders: BufferGeometry;
  splitSign: number;
  getYear: () => number;
}

export function LandOutlines({ coastline, borders, splitSign, getYear }: LandOutlinesProps) {
  const coastMaterial = useMemo(
    () =>
      new ShaderMaterial({
        vertexShader,
        fragmentShader,
        uniforms: {
          uColor: { value: new Color('#8fb4c4') },
          uOpacity: { value: 0.34 },
          uSplitNormal: { value: splitPlane.normal },
          uSplitSign: { value: splitSign },
        },
        transparent: true,
        depthWrite: false,
        blending: AdditiveBlending,
      }),
    [splitSign],
  );

  const borderMaterial = useMemo(
    () =>
      new ShaderMaterial({
        vertexShader,
        fragmentShader,
        uniforms: {
          uColor: { value: new Color('#c8a96a') },
          uOpacity: { value: 0 },
          uSplitNormal: { value: splitPlane.normal },
          uSplitSign: { value: splitSign },
        },
        transparent: true,
        depthWrite: false,
        blending: AdditiveBlending,
      }),
    [splitSign],
  );

  const borderOpacity = useRef(0);

  useFrame((_, delta) => {
    coastMaterial.uniforms.uSplitSign.value = splitSign;
    borderMaterial.uniforms.uSplitSign.value = splitSign;
    // Modern political borders would be an anachronism over most of the
    // timeline, so they only surface once nation-state boundaries do.
    const target = smoothstep(1850, 1975, getYear()) * 0.16;
    borderOpacity.current += (target - borderOpacity.current) * Math.min(1, delta * 3);
    borderMaterial.uniforms.uOpacity.value = borderOpacity.current;
  });

  return (
    <group renderOrder={2}>
      <lineSegments geometry={coastline} renderOrder={2} raycast={() => null}>
        <primitive object={coastMaterial} attach="material" />
      </lineSegments>
      <lineSegments geometry={borders} renderOrder={2} raycast={() => null}>
        <primitive object={borderMaterial} attach="material" />
      </lineSegments>
    </group>
  );
}
