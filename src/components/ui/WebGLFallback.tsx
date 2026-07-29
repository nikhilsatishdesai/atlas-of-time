import { useMemo, useState } from 'react';
import { atlas } from '../../data/atlas';
import { formatYearRange } from '../../systems/time/formatYear';

/**
 * Without WebGL the globe cannot exist, but the history still can. This falls
 * back to the same curated dataset as a readable chronology rather than a dead
 * end.
 */
export function WebGLFallback({ reason }: { reason?: string | null }) {
  const [chapterIndex, setChapterIndex] = useState(0);
  const chapter = atlas.chapters[chapterIndex];

  const events = useMemo(
    () => atlas.events.filter((event) => event.chapterId === chapter?.id),
    [chapter],
  );

  return (
    <div className="fallback" data-testid="webgl-fallback">
      <header className="fallback__head">
        <span className="eyebrow">Atlas of Time</span>
        <h1>{atlas.meta.title}</h1>
        <p>{atlas.meta.tagline}</p>
        <p className="fallback__notice">
          {reason ??
            'This browser could not start WebGL, so the 3D globe is unavailable. The curated history is below.'}
        </p>
      </header>

      <nav className="fallback__chapters" aria-label="Chapters">
        {atlas.chapters.map((candidate, index) => (
          <button
            key={candidate.id}
            type="button"
            aria-current={index === chapterIndex ? 'true' : undefined}
            onClick={() => setChapterIndex(index)}
          >
            {candidate.order}. {candidate.title}
          </button>
        ))}
      </nav>

      {chapter && (
        <section className="fallback__chapter">
          <h2>{chapter.title}</h2>
          <p className="fallback__range">{formatYearRange(chapter.startYear, chapter.endYear)}</p>
          <p>{chapter.narration}</p>
          <ul>
            {events.map((event) => (
              <li key={event.id}>
                <h3>{event.title}</h3>
                <p className="fallback__range">
                  {formatYearRange(event.year, event.endYear)} · {event.region}
                </p>
                <p>{event.summary}</p>
                <p>{event.significance}</p>
              </li>
            ))}
          </ul>
        </section>
      )}

      <footer className="fallback__foot">
        <p>{atlas.meta.disclaimer}</p>
      </footer>
    </div>
  );
}
