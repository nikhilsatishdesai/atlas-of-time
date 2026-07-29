export const ABSOLUTE_MIN_DISTANCE = 1.62;

/** The globe opens looking at Afro-Eurasia, where the earliest content sits. */
export const HOME_LAT = 22;
export const HOME_LON = 48;

/**
 * Camera distance that renders the globe at the intended share of the viewport.
 *
 * On desktop the globe is sized to sit just inside the timeline ring; on narrow
 * screens the ring becomes a bottom scrubber, so the globe can take almost the
 * full width instead.
 *
 * The projected silhouette of a sphere of radius 1 at distance d subtends
 * `asin(1/d)`, so solving for d from a target pixel diameter keeps the framing
 * exact rather than approximate at close range.
 */
export function distanceForViewport(width: number, height: number, fovDegrees: number): number {
  const narrow = width < 900;
  const targetDiameterPx = narrow
    ? Math.min(width * 0.94, height * 0.46)
    : Math.min(height * 0.6, width * 0.48);
  const halfFov = ((fovDegrees / 2) * Math.PI) / 180;
  const k = (targetDiameterPx / height) * Math.tan(halfFov) || 0.2;
  return Math.max(ABSOLUTE_MIN_DISTANCE + 0.4, 1 / Math.sin(Math.atan(k)));
}

/** Projected radius in pixels of the unit globe at a given camera distance. */
export function projectedRadiusPx(distance: number, height: number, fovDegrees: number): number {
  const halfFov = ((fovDegrees / 2) * Math.PI) / 180;
  return (height / 2) * (Math.tan(Math.asin(Math.min(0.999, 1 / distance))) / Math.tan(halfFov));
}
