import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  Color,
  Euler,
  Group,
  Line,
  ShaderMaterial,
  Vector3,
} from 'three';
import { SPLIT_FRAG, SPLIT_PARS_FRAG, SPLIT_PARS_VERT, splitPlane } from '../../systems/globe/shaderChunks';
import { smoothstep } from '../../systems/territory/equirectPainter';

interface OrbitSpec {
  radius: number;
  inclination: number;
  node: number;
  speed: number;
  satellites: number;
}

const ORBITS: OrbitSpec[] = [
  { radius: 1.22, inclination: 0.9, node: 0.2, speed: 0.34, satellites: 3 },
  { radius: 1.3, inclination: 1.52, node: 1.9, speed: -0.26, satellites: 3 },
  { radius: 1.16, inclination: 0.45, node: 3.4, speed: 0.42, satellites: 2 },
  { radius: 1.44, inclination: 1.1, node: 2.6, speed: -0.19, satellites: 2 },
  { radius: 1.46, inclination: 0.08, node: 0.9, speed: 0.12, satellites: 3 },
];

const lineVertex = /* glsl */ `
${SPLIT_PARS_VERT}
attribute float aAngle;
varying float vAngle;
void main() {
  vec4 world = modelMatrix * vec4(position, 1.0);
  vWorldPos = world.xyz;
  vAngle = aAngle;
  gl_Position = projectionMatrix * viewMatrix * world;
}
`;

const lineFragment = /* glsl */ `
${SPLIT_PARS_FRAG}
uniform vec3 uColor;
uniform float uOpacity;
varying float vAngle;
void main() {
  ${SPLIT_FRAG}
  if (uOpacity < 0.004) discard;
  gl_FragColor = vec4(uColor, uOpacity);
}
`;

const pointVertex = /* glsl */ `
${SPLIT_PARS_VERT}
attribute float aAlpha;
varying float vAlpha;
void main() {
  vAlpha = aAlpha;
  vec4 world = modelMatrix * vec4(position, 1.0);
  vWorldPos = world.xyz;
  vec4 mvPosition = viewMatrix * world;
  gl_PointSize = 0.055 * (260.0 / max(0.001, -mvPosition.z));
  gl_Position = projectionMatrix * mvPosition;
}
`;

const pointFragment = /* glsl */ `
${SPLIT_PARS_FRAG}
uniform vec3 uColor;
uniform float uOpacity;
varying float vAlpha;
void main() {
  ${SPLIT_FRAG}
  vec2 p = gl_PointCoord * 2.0 - 1.0;
  float d = dot(p, p);
  if (d > 1.0) discard;
  float core = exp(-d * 4.0);
  float a = core * vAlpha * uOpacity;
  if (a < 0.004) discard;
  gl_FragColor = vec4(uColor * core * 1.8, a);
}
`;

function orbitGeometry(radius: number, segments = 180): BufferGeometry {
  const positions = new Float32Array((segments + 1) * 3);
  const angles = new Float32Array(segments + 1);
  for (let i = 0; i <= segments; i++) {
    const angle = (i / segments) * Math.PI * 2;
    positions[i * 3] = Math.cos(angle) * radius;
    positions[i * 3 + 1] = 0;
    positions[i * 3 + 2] = Math.sin(angle) * radius;
    angles[i] = angle;
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(positions, 3));
  geometry.setAttribute('aAngle', new BufferAttribute(angles, 1));
  return geometry;
}

/**
 * Orbital infrastructure for the closing chapters. Nothing appears before 1957,
 * and the traces thicken through the satellite era — the final composition earns
 * its density from the timeline rather than being decoration.
 */
export function OrbitalTraces({ getYear, splitSign }: { getYear: () => number; splitSign: number }) {
  const groupRef = useRef<Group>(null);
  const satelliteCount = ORBITS.reduce((sum, orbit) => sum + orbit.satellites, 0);

  const geometries = useMemo(() => ORBITS.map((orbit) => orbitGeometry(orbit.radius)), []);

  const satelliteGeometry = useMemo(() => {
    const geo = new BufferGeometry();
    geo.setAttribute('position', new BufferAttribute(new Float32Array(satelliteCount * 3), 3));
    geo.setAttribute('aAlpha', new BufferAttribute(new Float32Array(satelliteCount), 1));
    geo.boundingSphere = null;
    return geo;
  }, [satelliteCount]);

  const lineMaterial = useMemo(
    () =>
      new ShaderMaterial({
        vertexShader: lineVertex,
        fragmentShader: lineFragment,
        uniforms: {
          uColor: { value: new Color('#7fd4e0') },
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

  const pointMaterial = useMemo(
    () =>
      new ShaderMaterial({
        vertexShader: pointVertex,
        fragmentShader: pointFragment,
        uniforms: {
          uColor: { value: new Color('#dff2f6') },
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

  // `<line>` collides with the SVG intrinsic element in JSX, so the orbit paths
  // are constructed as three objects and mounted as primitives.
  const orbitLines = useMemo(
    () =>
      ORBITS.map((orbit, index) => {
        const line = new Line(geometries[index], lineMaterial);
        line.rotation.set(orbit.inclination, orbit.node, 0);
        line.raycast = () => undefined;
        return line;
      }),
    [geometries, lineMaterial],
  );

  useEffect(
    () => () => {
      geometries.forEach((geometry) => geometry.dispose());
      satelliteGeometry.dispose();
      lineMaterial.dispose();
      pointMaterial.dispose();
    },
    [geometries, satelliteGeometry, lineMaterial, pointMaterial],
  );

  const elapsed = useRef(0);
  const opacity = useRef(0);
  const scratch = useMemo(() => ({ point: new Vector3(), euler: new Euler() }), []);

  useFrame((_, delta) => {
    const group = groupRef.current;
    if (!group) return;
    elapsed.current += delta;

    const year = getYear();
    const target = smoothstep(1957, 2005, year);
    opacity.current += (target - opacity.current) * Math.min(1, delta * 3);
    group.visible = opacity.current > 0.01;
    lineMaterial.uniforms.uOpacity.value = opacity.current * 0.075;
    pointMaterial.uniforms.uOpacity.value = opacity.current;
    lineMaterial.uniforms.uSplitSign.value = splitSign;
    pointMaterial.uniforms.uSplitSign.value = splitSign;
    if (!group.visible) return;

    const positions = satelliteGeometry.getAttribute('position') as BufferAttribute;
    const alphas = satelliteGeometry.getAttribute('aAlpha') as BufferAttribute;
    let index = 0;
    for (const orbit of ORBITS) {
      scratch.euler.set(orbit.inclination, orbit.node, 0);
      for (let i = 0; i < orbit.satellites; i++) {
        const angle = (i / orbit.satellites) * Math.PI * 2 + elapsed.current * orbit.speed;
        scratch.point.set(Math.cos(angle) * orbit.radius, 0, Math.sin(angle) * orbit.radius);
        scratch.point.applyEuler(scratch.euler);
        positions.setXYZ(index, scratch.point.x, scratch.point.y, scratch.point.z);
        alphas.setX(index, 0.8);
        index++;
      }
    }
    satelliteGeometry.setDrawRange(0, index);
    positions.needsUpdate = true;
    alphas.needsUpdate = true;
  });

  return (
    <group ref={groupRef} renderOrder={20}>
      {orbitLines.map((line, index) => (
        <primitive key={index} object={line} />
      ))}
      <points frustumCulled={false} raycast={() => null}>
        <primitive object={satelliteGeometry} attach="geometry" />
        <primitive object={pointMaterial} attach="material" />
      </points>
    </group>
  );
}
