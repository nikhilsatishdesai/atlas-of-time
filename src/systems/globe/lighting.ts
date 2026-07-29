import { Vector3 } from 'three';

/**
 * The key light is anchored to the camera rather than to a simulated sun.
 *
 * A physically-correct terminator regularly leaves whichever region the user is
 * reading about in complete darkness. Offsetting the light from the view keeps a
 * night crescent — and therefore the city-light story — permanently visible
 * without ever hiding the subject. The visual spec explicitly asks for artistic
 * rather than astronomical lighting.
 */
export const sunDirection = new Vector3(1, 0, 0);

const dir = new Vector3();
const right = new Vector3();
const up = new Vector3();
const WORLD_UP = new Vector3(0, 1, 0);

const AZIMUTH = 0.82;
const ELEVATION = 0.62;

export function updateSunDirection(cameraPosition: Vector3): void {
  dir.copy(cameraPosition).normalize();
  right.crossVectors(WORLD_UP, dir);
  if (right.lengthSq() < 1e-6) right.set(1, 0, 0);
  right.normalize();
  up.crossVectors(dir, right).normalize();

  sunDirection
    .copy(dir)
    .multiplyScalar(Math.cos(AZIMUTH))
    .addScaledVector(right, -Math.sin(AZIMUTH) * Math.cos(ELEVATION))
    .addScaledVector(up, Math.sin(AZIMUTH) * Math.sin(ELEVATION))
    .normalize();
}
