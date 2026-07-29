import { useAtlasStore } from '../state/atlasStore';
import { guidedRunner } from './guided/guidedRunner';
import { timeClock } from './time/timeClock';
import { TIMELINE_END, TIMELINE_START } from './time/timeMapping';
import type { HistoricalMode, Selection } from '../types/history';

export interface AtlasTestHook {
  jumpToYear(year: number): void;
  getYear(): number;
  setMode(mode: HistoricalMode): void;
  select(selection: Selection | null): void;
  startJourney(chapter?: number): void;
  jumpToChapter(chapter: number): void;
  exitJourney(): void;
  setCompare(patch: Record<string, unknown>): void;
  state(): Record<string, unknown>;
}

/**
 * A deliberately small automation surface.
 *
 * End-to-end tests cannot reliably drag a 3D marker or a curved SVG arc across
 * every viewport, and screenshot tooling needs to reach an exact year. Exposing
 * these few operations keeps the tests testing behaviour rather than fighting
 * pointer maths — it reads state and drives the same actions the UI does.
 */
export function installTestHook(): void {
  const hook: AtlasTestHook = {
    jumpToYear: (year) => timeClock.jumpToYear(year),
    getYear: () => timeClock.year,
    setMode: (mode) => useAtlasStore.getState().setMode(mode),
    select: (selection) => useAtlasStore.getState().select(selection),
    startJourney: (chapter = 0) => guidedRunner.start(chapter),
    jumpToChapter: (chapter) => guidedRunner.jumpToChapter(chapter, true),
    exitJourney: () => guidedRunner.exit(),
    setCompare: (patch) => useAtlasStore.getState().setCompare(patch as never),
    state: () => {
      const state = useAtlasStore.getState();
      return {
        year: timeClock.year,
        timelineStart: TIMELINE_START,
        timelineEnd: TIMELINE_END,
        mode: state.mode,
        status: state.status,
        selection: state.selection,
        guided: state.guided,
        compare: state.compare,
        quality: state.quality,
        reducedMotion: state.reducedMotion,
        visibleEvents: state.visibleEventIds.length,
      };
    },
  };

  (window as unknown as { __atlas?: AtlasTestHook }).__atlas = hook;
}
