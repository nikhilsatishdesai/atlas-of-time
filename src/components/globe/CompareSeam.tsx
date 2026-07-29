import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  Color,
  Group,
  Line,
  ShaderMaterial,
  Vector3,
} from 'three';
import { splitPlane } from '../../systems/globe/shaderChunks';

const FORWARD = new Vector3(0, 0, 1);

const vertexShader = /* glsl */ `
attribute float aAngle;
varying float vAngle;
void main() {
  vAngle = aAngle;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

const fragmentShader = /* glsl */ `
uniform vec3 uColor;
uniform float uOpacity;
uniform float uTime;
varying float vAngle;
void main() {
  float shimmer = 0.68 + 0.32 * sin(vAngle * 3.0 - uTime * 1.1);
  gl_FragColor = vec4(uColor * shimmer, uOpacity * shimmer);
}
`;

function ringGeometry(radius: number, segments = 256): BufferGeometry {
  const positions = new Float32Array((segments + 1) * 3);
  const angles = new Float32Array(segments + 1);
  for (let i = 0; i <= segments; i++) {
    const angle = (i / segments) * Math.PI * 2;
    positions[i * 3] = Math.cos(angle) * radius;
    positions[i * 3 + 1] = Math.sin(angle) * radius;
    positions[i * 3 + 2] = 0;
    angles[i] = angle;
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(positions, 3));
  geometry.setAttribute('aAngle', new BufferAttribute(angles, 1));
  return geometry;
}

/**
 * The luminous edge where the two eras meet. It is a circle lying in the split
 * plane, so viewed edge-on it reads as a single vertical incision through the
 * globe — and if the user tilts the camera, the cut opens into an ellipse that
 * makes the geometry of the comparison legible.
 */
export function CompareSeam({ active }: { active: boolean }) {
  const groupRef = useRef<Group>(null);
  const inner = useMemo(() => ringGeometry(1.0015), []);
  const outer = useMemo(() => ringGeometry(1.058), []);

  const material = useMemo(
    () =>
      new ShaderMaterial({
        vertexShader,
        fragmentShader,
        uniforms: {
          uColor: { value: new Color('#e6cf9a') },
          uOpacity: { value: 0 },
          uTime: { value: 0 },
        },
        transparent: true,
        depthWrite: false,
        depthTest: false,
        blending: AdditiveBlending,
      }),
    [],
  );

  const haloMaterial = useMemo(
    () =>
      new ShaderMaterial({
        vertexShader,
        fragmentShader,
        uniforms: {
          uColor: { value: new Color('#7fd4e0') },
          uOpacity: { value: 0 },
          uTime: { value: 0 },
        },
        transparent: true,
        depthWrite: false,
        depthTest: false,
        blending: AdditiveBlending,
      }),
    [],
  );

  // `<line>` collides with the SVG intrinsic element in JSX, so the three
  // objects are constructed directly and mounted as primitives.
  const innerLine = useMemo(() => {
    const line = new Line(inner, material);
    line.raycast = () => undefined;
    return line;
  }, [inner, material]);

  const outerLine = useMemo(() => {
    const line = new Line(outer, haloMaterial);
    line.raycast = () => undefined;
    return line;
  }, [outer, haloMaterial]);

  useEffect(
    () => () => {
      inner.dispose();
      outer.dispose();
      material.dispose();
      haloMaterial.dispose();
    },
    [inner, outer, material, haloMaterial],
  );

  const opacity = useRef(0);

  useFrame((_, delta) => {
    const group = groupRef.current;
    if (!group) return;
    group.quaternion.setFromUnitVectors(FORWARD, splitPlane.normal);
    const target = active ? 1 : 0;
    opacity.current += (target - opacity.current) * Math.min(1, delta * 5);
    material.uniforms.uOpacity.value = opacity.current * 0.85;
    haloMaterial.uniforms.uOpacity.value = opacity.current * 0.28;
    material.uniforms.uTime.value += delta;
    haloMaterial.uniforms.uTime.value += delta;
    group.visible = opacity.current > 0.01;
  });

  return (
    <group ref={groupRef} renderOrder={40}>
      <primitive object={innerLine} />
      <primitive object={outerLine} />
    </group>
  );
}
