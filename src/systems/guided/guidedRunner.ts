import { atlas } from '../../data/atlas';
import { useAtlasStore, type GuidedPhase } from '../../state/atlasStore';
import { cameraDirector } from '../camera/cameraDirector';
import { timeClock } from '../time/timeClock';
import { smoothstep } from '../territory/equirectPainter';
import type { GuidedChapter, HistoricalMode } from '../../types/history';

export const GUIDED_TARGET_MS = 10 * 60 * 1000;

export interface GuidedStep {
  phase: GuidedPhase;
  chapterIndex: number;
  beatIndex: number;
  durationMs: number;
  /** Portion of the step spent travelling; the remainder holds. */
  moveMs: number;
  fromYear: number;
  toYear: number;
  lat: number;
  lon: number;
  distance: number;
  focusEventId?: string;
}

interface BuildOptions {
  targetMs?: number;
}

/**
 * Compiles the twelve authored chapters into a flat, deterministic step list.
 *
 * Beat holds are stretched by a single computed factor so the finished journey
 * lands on the ten-minute running time the brief asks for, without hand-tuning
 * forty-four individual beats every time the content changes.
 */
export function buildGuidedPlan(
  chapters: GuidedChapter[],
  { targetMs = GUIDED_TARGET_MS }: BuildOptions = {},
): GuidedStep[] {
  if (chapters.length === 0) return [];

  const INTRO_MS = 6500;
  const CHAPTER_INTRO_MS = 4200;
  const CHAPTER_OUTRO_MS = 1800;
  const FINAL_MS = 24000;

  let moveTotal = 0;
  let holdTotal = 0;
  for (const chapter of chapters) {
    for (const beat of chapter.cameraBeats) {
      moveTotal += beat.durationMs;
      holdTotal += beat.holdMs;
    }
  }

  const fixed =
    INTRO_MS + FINAL_MS + chapters.length * (CHAPTER_INTRO_MS + CHAPTER_OUTRO_MS) + moveTotal;
  const holdScale = holdTotal > 0 ? Math.min(9, Math.max(1, (targetMs - fixed) / holdTotal)) : 1;

  const steps: GuidedStep[] = [];
  const first = chapters[0];

  steps.push({
    phase: 'intro',
    chapterIndex: 0,
    beatIndex: -1,
    durationMs: INTRO_MS,
    moveMs: INTRO_MS * 0.8,
    fromYear: first.startYear,
    toYear: first.startYear,
    lat: first.cameraBeats[0]?.lat ?? 20,
    lon: first.cameraBeats[0]?.lon ?? 40,
    distance: 4.6,
  });

  chapters.forEach((chapter, chapterIndex) => {
    const beats = chapter.cameraBeats;
    const span = chapter.endYear - chapter.startYear;
    const previousEnd = chapterIndex === 0 ? chapter.startYear : chapters[chapterIndex - 1].endYear;

    steps.push({
      phase: 'intro',
      chapterIndex,
      beatIndex: -1,
      durationMs: CHAPTER_INTRO_MS,
      moveMs: CHAPTER_INTRO_MS,
      fromYear: previousEnd,
      toYear: chapter.startYear,
      lat: beats[0]?.lat ?? 20,
      lon: beats[0]?.lon ?? 40,
      distance: Math.min(4.4, (beats[0]?.distance ?? 2.6) + 1.4),
    });

    beats.forEach((beat, beatIndex) => {
      const from = chapter.startYear + (span * beatIndex) / beats.length;
      const to = chapter.startYear + (span * (beatIndex + 1)) / beats.length;
      steps.push({
        phase: 'beat',
        chapterIndex,
        beatIndex,
        durationMs: beat.durationMs + beat.holdMs * holdScale,
        moveMs: beat.durationMs,
        fromYear: from,
        toYear: to,
        lat: beat.lat,
        lon: beat.lon,
        distance: beat.distance,
        focusEventId: chapter.focusEventIds[beatIndex],
      });
    });

    steps.push({
      phase: 'outro',
      chapterIndex,
      beatIndex: beats.length - 1,
      durationMs: CHAPTER_OUTRO_MS,
      moveMs: CHAPTER_OUTRO_MS,
      fromYear: chapter.endYear - span * 0.02,
      toYear: chapter.endYear,
      lat: beats[beats.length - 1]?.lat ?? 20,
      lon: beats[beats.length - 1]?.lon ?? 40,
      distance: Math.min(5, (beats[beats.length - 1]?.distance ?? 2.6) + 1.1),
    });
  });

  const last = chapters[chapters.length - 1];
  steps.push({
    phase: 'final',
    chapterIndex: chapters.length - 1,
    beatIndex: -1,
    durationMs: FINAL_MS,
    moveMs: FINAL_MS * 0.55,
    fromYear: last.endYear,
    toYear: last.endYear,
    lat: 18,
    lon: 30,
    distance: 5.2,
  });

  return steps;
}

export function planDuration(steps: GuidedStep[]): number {
  return steps.reduce((total, step) => total + step.durationMs, 0);
}

class GuidedRunner {
  private plan: GuidedStep[] = [];
  private index = 0;
  private stepElapsed = 0;
  private totalElapsed = 0;
  private totalMs = 0;
  private publishAccumulator = 0;
  private previousMode: HistoricalMode = 'civilisations';

  running = false;
  paused = false;

  get chapters(): GuidedChapter[] {
    return atlas.chapters;
  }

  private ensurePlan(): void {
    if (this.plan.length === 0) {
      this.plan = buildGuidedPlan(atlas.chapters);
      this.totalMs = planDuration(this.plan);
    }
  }

  get durationMs(): number {
    this.ensurePlan();
    return this.totalMs;
  }

  start(fromChapter = 0): void {
    this.ensurePlan();
    const store = useAtlasStore.getState();
    this.previousMode = store.mode;
    store.select(null);
    this.running = true;
    this.paused = false;
    timeClock.scripted = true;
    this.jumpToChapter(fromChapter, true);
    this.publish('running', true);
  }

  pause(): void {
    if (!this.running) return;
    this.paused = true;
    cameraDirector.cancel();
    this.publish('paused', true);
  }

  resume(): void {
    if (!this.running) return;
    this.paused = false;
    this.enterStep(false);
    this.publish('running', true);
  }

  exit(): void {
    // Also reachable from the completed state, where the runner has already
    // stopped ticking but the final composition is still on screen.
    if (!this.running && useAtlasStore.getState().guided.status === 'idle') return;
    this.running = false;
    this.paused = false;
    timeClock.scripted = false;
    cameraDirector.cancel();
    useAtlasStore.getState().setMode(this.previousMode);
    this.publish('idle', true);
  }

  replay(): void {
    this.start(0);
  }

  nextChapter(): void {
    const current = this.plan[this.index]?.chapterIndex ?? 0;
    if (current >= this.chapters.length - 1) {
      this.finish();
      return;
    }
    this.jumpToChapter(current + 1, true);
  }

  previousChapter(): void {
    const current = this.plan[this.index]?.chapterIndex ?? 0;
    this.jumpToChapter(Math.max(0, current - 1), true);
  }

  jumpToChapter(chapterIndex: number, restartTimeline: boolean): void {
    this.ensurePlan();
    const target = this.plan.findIndex(
      (step) => step.chapterIndex === chapterIndex && step.phase === 'intro' && step.beatIndex === -1,
    );
    this.index = target >= 0 ? target : 0;
    this.stepElapsed = 0;
    this.totalElapsed = this.plan.slice(0, this.index).reduce((sum, step) => sum + step.durationMs, 0);
    if (restartTimeline) {
      const chapter = this.chapters[chapterIndex];
      if (chapter) timeClock.jumpToYear(chapter.startYear);
    }
    this.enterStep(true);
    this.publish(this.paused ? 'paused' : 'running', true);
  }

  private enterStep(fly: boolean): void {
    const step = this.plan[this.index];
    if (!step) return;
    const store = useAtlasStore.getState();
    const chapter = this.chapters[step.chapterIndex];
    if (chapter?.mode) store.setMode(chapter.mode);
    store.select(step.focusEventId ? { kind: 'event', id: step.focusEventId } : null);
    if (fly) {
      cameraDirector.flyTo({
        lat: step.lat,
        lon: step.lon,
        distance: cameraDirector.scaleDistance(step.distance),
        durationMs: Math.max(400, step.moveMs),
      });
    }
  }

  private finish(): void {
    this.index = this.plan.length - 1;
    this.stepElapsed = this.plan[this.index]?.durationMs ?? 0;
    this.totalElapsed = this.totalMs;
    this.running = false;
    timeClock.scripted = false;
    this.publish('complete', true);
  }

  tick(deltaMs: number): void {
    if (!this.running || this.paused) return;
    this.ensurePlan();
    const step = this.plan[this.index];
    if (!step) return;

    this.stepElapsed += deltaMs;
    this.totalElapsed = Math.min(this.totalMs, this.totalElapsed + deltaMs);

    const progress = Math.min(1, this.stepElapsed / step.durationMs);
    // Timeline travel is eased over the whole step so the years drift rather
    // than jerk between camera moves.
    const eased = smoothstep(0, 1, Math.min(1, this.stepElapsed / Math.max(1, step.moveMs)));
    timeClock.setTargetYear(step.fromYear + (step.toYear - step.fromYear) * eased);

    if (progress >= 1) {
      if (this.index >= this.plan.length - 1) {
        this.finish();
        return;
      }
      this.index += 1;
      this.stepElapsed = 0;
      this.enterStep(true);
      this.publish('running', true);
      return;
    }

    this.publishAccumulator += deltaMs;
    if (this.publishAccumulator > 120) {
      this.publishAccumulator = 0;
      this.publish('running', false);
    }
  }

  private publish(status: 'idle' | 'running' | 'paused' | 'complete', immediate: boolean): void {
    const step = this.plan[this.index];
    const store = useAtlasStore.getState();
    store.setGuided({
      status,
      chapterIndex: step?.chapterIndex ?? 0,
      beatIndex: step?.beatIndex ?? 0,
      phase: step?.phase ?? 'intro',
      progress: this.totalMs > 0 ? Math.min(1, this.totalElapsed / this.totalMs) : 0,
      elapsedMs: this.totalElapsed,
      totalMs: this.totalMs,
    });
    if (immediate) this.publishAccumulator = 0;
  }
}

export const guidedRunner = new GuidedRunner();
