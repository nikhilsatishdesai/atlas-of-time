import { useEffect, useRef, useState } from 'react';
import { timeClock } from '../systems/time/timeClock';

/**
 * React-facing views of the timeline.
 *
 * The continuous year lives outside React (see `timeClock`); these hooks let DOM
 * components follow it at a rate appropriate to what they display, instead of
 * every component re-rendering on every frame.
 */
export function useSmoothYear(minDelta = 0.4): number {
  const [year, setYear] = useState(() => timeClock.year);
  const last = useRef(year);

  useEffect(() => {
    return timeClock.subscribe((next) => {
      if (Math.abs(next - last.current) < minDelta) return;
      last.current = next;
      setYear(next);
    });
  }, [minDelta]);

  return year;
}

/** Throttled by wall clock — for lists whose membership changes slowly. */
export function useCoarseYear(intervalMs = 140): number {
  const [year, setYear] = useState(() => timeClock.year);
  const lastTime = useRef(0);

  useEffect(() => {
    return timeClock.subscribe((next) => {
      const now = performance.now();
      if (now - lastTime.current < intervalMs) return;
      lastTime.current = now;
      setYear(next);
    });
  }, [intervalMs]);

  return year;
}
