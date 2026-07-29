import { Vector3, type PerspectiveCamera } from 'three';
import { latLonToVec3, slerpSurface } from '../geo/sphere';

export interface FlyToOptions {
  lat: number;
  lon: number;
  distance?: number;
  durationMs?: number;
}

function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

/**
 * Owns authored camera movement. Every flight is a slerp between two directions
 * on the sphere plus an eased distance change, which produces the curved arc the
 * interaction spec asks for and never swings through the planet.
 *
 * Any user input cancels the flight immediately — the camera is on loan, not
 * taken away.
 */
class CameraDirector {
  private startDirection = new Vector3(0, 0, 1);
  private endDirection = new Vector3(0, 0, 1);
  private startDistance = 3.2;
  private endDistance = 3.2;
  private elapsed = 0;
  private duration = 0;
  private captured = false;
  private resolve: (() => void) | null = null;

  active = false;
  /** Distance a flight falls back to when none is specified. */
  defaultDistance = 3.2;
  reducedMotion = false;

  /**
   * Authored camera distances are written against a nominal desktop framing.
   * Rescaling them against the current framing keeps a chapter beat equally
   * close on a phone, where the whole globe has to sit much further away.
   */
  scaleDistance(authored: number): number {
    return (authored / 3.2) * this.defaultDistance;
  }

  flyTo(options: FlyToOptions): Promise<void> {
    this.cancel();
    latLonToVec3(options.lat, options.lon, 1, this.endDirection);
    const min = Math.max(1.62, this.defaultDistance * 0.42);
    const max = this.defaultDistance * 1.65;
    this.endDistance = Math.max(min, Math.min(max, options.distance ?? this.defaultDistance));
    this.duration = this.reducedMotion ? 260 : Math.max(220, options.durationMs ?? 1900);
    this.elapsed = 0;
    this.captured = false;
    this.active = true;
    return new Promise((resolve) => {
      this.resolve = resolve;
    });
  }

  cancel(): void {
    if (this.resolve) {
      const resolve = this.resolve;
      this.resolve = null;
      resolve();
    }
    this.active = false;
    this.captured = false;
  }

  /** Returns true when the director moved the camera this frame. */
  update(camera: PerspectiveCamera, deltaSeconds: number): boolean {
    if (!this.active) return false;

    if (!this.captured) {
      this.startDirection.copy(camera.position).normalize();
      this.startDistance = camera.position.length();
      this.captured = true;
      if (this.startDirection.lengthSq() < 1e-8) this.startDirection.set(0, 0, 1);
    }

    this.elapsed += deltaSeconds * 1000;
    const raw = Math.min(1, this.elapsed / this.duration);
    const t = easeInOutCubic(raw);

    const direction = slerpSurface(this.startDirection, this.endDirection, t);
    // Ease outward slightly at the midpoint so the flight arcs rather than skims.
    const lift = this.reducedMotion ? 0 : Math.sin(Math.PI * raw) * 0.18;
    const distance = this.startDistance + (this.endDistance - this.startDistance) * t + lift;
    camera.position.copy(direction).multiplyScalar(distance);
    camera.lookAt(0, 0, 0);

    if (raw >= 1) {
      this.active = false;
      this.captured = false;
      const resolve = this.resolve;
      this.resolve = null;
      resolve?.();
    }
    return true;
  }
}

export const cameraDirector = new CameraDirector();
