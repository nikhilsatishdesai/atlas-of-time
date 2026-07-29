import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import type { PerspectiveCamera } from 'three';
import { cameraDirector } from '../../systems/camera/cameraDirector';
import { splitPlane } from '../../systems/globe/shaderChunks';
import { updateSunDirection } from '../../systems/globe/lighting';
import { viewState } from '../../systems/globe/viewState';
import {
  ABSOLUTE_MIN_DISTANCE,
  HOME_LAT,
  HOME_LON,
  distanceForViewport,
} from '../../systems/globe/framing';
import { latLonToVec3 } from '../../systems/geo/sphere';

interface CameraRigProps {
  autoDrift: boolean;
  reducedMotion: boolean;
  compareActive: boolean;
  onUserInteract: () => void;
}

export function CameraRig({ autoDrift, reducedMotion, compareActive, onUserInteract }: CameraRigProps) {
  const controlsRef = useRef<OrbitControlsImpl>(null);
  const { camera, size } = useThree();
  const framed = useRef(false);

  const base = useMemo(
    () => distanceForViewport(size.width, size.height, (camera as PerspectiveCamera).fov),
    [size.width, size.height, camera],
  );

  useEffect(() => {
    const distance = base;
    cameraDirector.defaultDistance = distance;
    viewState.baseDistance = distance;

    if (!framed.current) {
      framed.current = true;
      latLonToVec3(HOME_LAT, HOME_LON, distance, camera.position);
    } else {
      // Later resizes only rescale; the user's rotation is preserved.
      camera.position.setLength(distance);
    }
    camera.lookAt(0, 0, 0);
    controlsRef.current?.update();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [base]);

  useEffect(() => {
    cameraDirector.reducedMotion = reducedMotion;
  }, [reducedMotion]);

  useEffect(() => {
    const controls = controlsRef.current;
    if (!controls) return;
    const handleStart = () => {
      cameraDirector.cancel();
      onUserInteract();
    };
    controls.addEventListener('start', handleStart);
    return () => controls.removeEventListener('start', handleStart);
  }, [onUserInteract]);

  useFrame((state, delta) => {
    const perspective = state.camera as PerspectiveCamera;
    const controls = controlsRef.current;
    const directed = cameraDirector.update(perspective, delta);
    if (directed && controls) controls.update();

    viewState.distance = perspective.position.length();
    updateSunDirection(perspective.position);

    if (compareActive) {
      // The split plane is rebuilt from the camera every frame so the seam stays
      // vertical on screen no matter how the globe is rotated.
      splitPlane.normal.set(0, 1, 0).cross(perspective.position).normalize();
      if (splitPlane.normal.lengthSq() < 1e-6) splitPlane.normal.set(1, 0, 0);
    }
  });

  return (
    <OrbitControls
      ref={controlsRef}
      enablePan={false}
      enableDamping
      dampingFactor={reducedMotion ? 0.24 : 0.075}
      rotateSpeed={0.42}
      zoomSpeed={0.6}
      minDistance={Math.max(ABSOLUTE_MIN_DISTANCE, base * 0.42)}
      maxDistance={base * 1.65}
      minPolarAngle={0.14}
      maxPolarAngle={Math.PI - 0.14}
      autoRotate={autoDrift && !reducedMotion}
      autoRotateSpeed={0.14}
      makeDefault
    />
  );
}
