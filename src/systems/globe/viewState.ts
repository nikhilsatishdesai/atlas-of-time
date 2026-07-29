/**
 * A tiny bridge from the render loop to DOM overlays that need to react to the
 * camera without re-rendering React every frame.
 */
export const viewState = {
  /** Current camera distance from the globe centre. */
  distance: 3.4,
  /** Distance at which the globe is framed to sit just inside the timeline ring. */
  baseDistance: 3.4,
};
