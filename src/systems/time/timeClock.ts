import { TIMELINE_START, clampYear, nearestAnchor, tToYear, yearToT } from './timeMapping';

type Listener = (year: number) => void;

/**
 * The timeline's continuous value lives here rather than in React state: it
 * changes every frame while scrubbing, and pushing that through the component
 * tree would re-render the whole experience sixty times a second.
 *
 * Position is integrated in normalised ring space so that damping and inertia
 * feel identical in 3000 BCE and in 2015, despite the non-linear year mapping.
 */
class TimeClock {
  private currentT = yearToT(TIMELINE_START);
  private targetT = yearToT(TIMELINE_START);
  private velocityT = 0;
  private listeners = new Set<Listener>();
  private lastNotified = Number.NaN;

  isDragging = false;
  reducedMotion = false;
  /** Set while the guided journey drives the timeline, which suppresses snapping. */
  scripted = false;

  get year(): number {
    return tToYear(this.currentT);
  }

  get targetYear(): number {
    return tToYear(this.targetT);
  }

  get t(): number {
    return this.currentT;
  }

  get targetT_(): number {
    return this.targetT;
  }

  get isSettled(): boolean {
    return Math.abs(this.targetT - this.currentT) < 1e-4 && Math.abs(this.velocityT) < 1e-4;
  }

  setTargetYear(year: number): void {
    this.targetT = yearToT(clampYear(year));
  }

  setTargetT(t: number): void {
    this.targetT = Math.min(1, Math.max(0, t));
  }

  nudgeT(delta: number): void {
    this.velocityT = 0;
    this.setTargetT(this.targetT + delta);
  }

  jumpToYear(year: number): void {
    const t = yearToT(clampYear(year));
    this.currentT = t;
    this.targetT = t;
    this.velocityT = 0;
    this.notify(true);
  }

  /** Called by the ring on release; `velocity` is normalised ring units per second. */
  applyInertia(velocity: number): void {
    if (this.reducedMotion) {
      this.velocityT = 0;
      this.snapToAnchor();
      return;
    }
    this.velocityT = Math.max(-1.2, Math.min(1.2, velocity));
  }

  tick(dtSeconds: number): void {
    const dt = Math.min(0.05, Math.max(0.0001, dtSeconds));

    if (!this.isDragging && this.velocityT !== 0) {
      this.targetT += this.velocityT * dt;
      this.velocityT *= Math.exp(-3.1 * dt);
      if (this.targetT <= 0 || this.targetT >= 1) this.velocityT = 0;
      this.targetT = Math.min(1, Math.max(0, this.targetT));
      if (Math.abs(this.velocityT) < 0.004) {
        this.velocityT = 0;
        this.snapToAnchor();
      }
    }

    const follow = this.reducedMotion ? 22 : 9;
    this.currentT += (this.targetT - this.currentT) * (1 - Math.exp(-follow * dt));
    if (Math.abs(this.targetT - this.currentT) < 1e-6) this.currentT = this.targetT;

    this.notify(false);
  }

  /** Gently pulls a slow-moving timeline onto a nearby historical anchor. */
  snapToAnchor(): void {
    if (this.scripted || this.isDragging) return;
    const anchor = nearestAnchor(tToYear(this.targetT));
    if (anchor) this.targetT = yearToT(anchor.year);
  }

  subscribe(listener: Listener): () => void {
    this.listeners.add(listener);
    listener(this.year);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private notify(force: boolean): void {
    const year = this.year;
    if (!force && Math.abs(year - this.lastNotified) < 0.05) return;
    this.lastNotified = year;
    for (const listener of this.listeners) listener(year);
  }
}

export const timeClock = new TimeClock();
