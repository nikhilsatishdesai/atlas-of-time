import { useEffect, useMemo } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { atlas } from '../../data/atlas';
import { useAtlasStore } from '../../state/atlasStore';
import { guidedRunner } from '../../systems/guided/guidedRunner';
import { audioEngine } from '../../systems/audio/audioEngine';
import { formatYearRange } from '../../systems/time/formatYear';

function formatClock(ms: number): string {
  const total = Math.max(0, Math.round(ms / 1000));
  const minutes = Math.floor(total / 60);
  const seconds = total % 60;
  return `${minutes}:${seconds.toString().padStart(2, '0')}`;
}

const CLOSING_LINE = 'The world did not arrive here by one road.';

export function GuidedJourney() {
  const guided = useAtlasStore((state) => state.guided);
  const reducedMotion = useAtlasStore((state) => state.reducedMotion);
  const muted = useAtlasStore((state) => state.muted);
  const chapter = atlas.chapters[guided.chapterIndex];
  const running = guided.status === 'running' || guided.status === 'paused';

  // A restrained tonal accent marks each chapter change when sound is on.
  useEffect(() => {
    if (!running || muted) return;
    audioEngine.accent([0, 3, 7, 10][guided.chapterIndex % 4], 0.1);
  }, [guided.chapterIndex, running, muted]);

  const totalLabel = useMemo(() => formatClock(guidedRunner.durationMs), []);

  if (!running && guided.status !== 'complete') {
    return (
      <button
        type="button"
        className="journey-launch"
        data-testid="start-journey"
        onClick={() => guidedRunner.start(0)}
      >
        <span className="journey-launch__label">The Story of the Human World</span>
        <span className="journey-launch__meta">Guided journey · {totalLabel}</span>
      </button>
    );
  }

  const isFinal = guided.phase === 'final' || guided.status === 'complete';

  return (
    <AnimatePresence>
      <motion.section
        className="journey"
        data-testid="journey-panel"
        aria-label="Guided journey"
        initial={reducedMotion ? { opacity: 0 } : { opacity: 0, y: 18 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0 }}
        transition={{ duration: reducedMotion ? 0.12 : 0.5, ease: [0.16, 1, 0.3, 1] }}
      >
        <div className="journey__progress" aria-hidden="true">
          <div className="journey__progress-fill" style={{ transform: `scaleX(${guided.progress})` }} />
        </div>

        <div className="journey__body">
          <div className="journey__chapter">
            <span className="eyebrow">
              {isFinal
                ? 'Final view'
                : `Chapter ${guided.chapterIndex + 1} of ${atlas.chapters.length}`}
            </span>
            <h2 data-testid="journey-chapter-title">
              {isFinal ? 'The Networked Planet' : chapter?.title}
            </h2>
            {chapter && !isFinal && (
              <p className="journey__range">{formatYearRange(chapter.startYear, chapter.endYear)}</p>
            )}
          </div>

          <p className="journey__narration" data-testid="journey-narration">
            {isFinal ? CLOSING_LINE : chapter?.narration}
          </p>
        </div>

        <div className="journey__controls">
          <button
            type="button"
            onClick={() => guidedRunner.previousChapter()}
            aria-label="Previous chapter"
            data-testid="journey-prev"
            disabled={guided.status === 'complete'}
          >
            ◀◀
          </button>
          {guided.status === 'paused' ? (
            <button
              type="button"
              onClick={() => guidedRunner.resume()}
              data-testid="journey-resume"
              aria-label="Resume journey"
            >
              ▶ Resume
            </button>
          ) : guided.status === 'complete' ? (
            <button
              type="button"
              onClick={() => guidedRunner.replay()}
              data-testid="journey-replay"
              aria-label="Replay journey"
            >
              ↻ Replay
            </button>
          ) : (
            <button
              type="button"
              onClick={() => guidedRunner.pause()}
              data-testid="journey-pause"
              aria-label="Pause journey"
            >
              ❚❚ Pause
            </button>
          )}
          <button
            type="button"
            onClick={() => guidedRunner.nextChapter()}
            aria-label="Skip to next chapter"
            data-testid="journey-next"
            disabled={guided.status === 'complete'}
          >
            ▶▶
          </button>
          <span className="journey__clock" aria-hidden="true">
            {formatClock(guided.elapsedMs)} / {formatClock(guided.totalMs)}
          </span>
          <button
            type="button"
            className="journey__exit"
            onClick={() => guidedRunner.exit()}
            data-testid="journey-exit"
          >
            Exit
          </button>
        </div>
      </motion.section>
    </AnimatePresence>
  );
}
