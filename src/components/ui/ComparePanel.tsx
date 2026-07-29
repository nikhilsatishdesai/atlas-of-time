import { useCallback, useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { useAtlasStore } from '../../state/atlasStore';
import { describeSelection } from '../../systems/describe';
import { cameraDirector } from '../../systems/camera/cameraDirector';
import { timeClock } from '../../systems/time/timeClock';
import { TIMELINE_END, TIMELINE_START, clampYear } from '../../systems/time/timeMapping';
import { formatYear } from '../../systems/time/formatYear';

interface YearInputProps {
  id: string;
  testId: string;
  value: number;
  onCommit: (year: number) => void;
}

/**
 * Holds its own draft text so the field can be emptied and retyped. A directly
 * controlled number input snaps back to the store value the moment it is
 * cleared, which makes editing a four-digit year almost impossible.
 */
function YearInput({ id, testId, value, onCommit }: YearInputProps) {
  const [draft, setDraft] = useState(String(value));
  const [editing, setEditing] = useState(false);

  useEffect(() => {
    if (!editing) setDraft(String(value));
  }, [value, editing]);

  return (
    <input
      id={id}
      type="number"
      inputMode="numeric"
      value={draft}
      min={TIMELINE_START}
      max={TIMELINE_END}
      step={1}
      data-testid={testId}
      onFocus={() => setEditing(true)}
      onBlur={() => {
        setEditing(false);
        setDraft(String(value));
      }}
      onChange={(event) => {
        setDraft(event.target.value);
        const parsed = Number.parseInt(event.target.value, 10);
        if (Number.isFinite(parsed)) onCommit(clampYear(parsed));
      }}
    />
  );
}

const PRESETS: Array<{ label: string; a: number; b: number }> = [
  { label: '1500 / now', a: 1500, b: 2026 },
  { label: '200 / 1500', a: 200, b: 1500 },
  { label: '1800 / 1945', a: 1800, b: 1945 },
  { label: '−500 / 1000', a: -500, b: 1000 },
];

export function CompareToggle() {
  const compare = useAtlasStore((state) => state.compare);
  const setCompare = useAtlasStore((state) => state.setCompare);
  const selection = useAtlasStore((state) => state.selection);

  const activate = useCallback(() => {
    const model = describeSelection(selection);
    const next = {
      active: true,
      anchorLat: model?.lat ?? compare.anchorLat,
      anchorLon: model?.lon ?? compare.anchorLon,
      anchorLabel: model?.title ?? compare.anchorLabel,
    };
    setCompare(next);
    cameraDirector.flyTo({
      lat: next.anchorLat,
      lon: next.anchorLon,
      distance: cameraDirector.defaultDistance * 0.94,
      durationMs: 1500,
    });
  }, [compare.anchorLabel, compare.anchorLat, compare.anchorLon, selection, setCompare]);

  const deactivate = useCallback(() => setCompare({ active: false }), [setCompare]);

  return (
    <button
      type="button"
      className="compare-toggle"
      aria-pressed={compare.active}
      data-testid="compare-toggle"
      onClick={() => (compare.active ? deactivate() : activate())}
    >
      {compare.active ? 'Exit compare' : 'Then vs Now'}
    </button>
  );
}

/**
 * The panel itself lives at shell level rather than beside the toggle: the dock
 * is transformed for centring, which would make it the containing block for any
 * absolutely positioned child.
 */
export function ComparePanel() {
  const compare = useAtlasStore((state) => state.compare);
  const setCompare = useAtlasStore((state) => state.setCompare);
  const isScrubbing = useAtlasStore((state) => state.isScrubbing);
  const reducedMotion = useAtlasStore((state) => state.reducedMotion);

  // While compare is open, dragging the ring drives whichever handle is being
  // edited — the dial stays the single instrument for choosing a date.
  useEffect(() => {
    if (!compare.active || !isScrubbing) return;
    let frame = 0;
    const follow = () => {
      frame = requestAnimationFrame(follow);
      const year = Math.round(timeClock.year);
      const key = compare.editing === 'A' ? 'yearA' : 'yearB';
      if (useAtlasStore.getState().compare[key] !== year) setCompare({ [key]: year });
    };
    frame = requestAnimationFrame(follow);
    return () => cancelAnimationFrame(frame);
  }, [compare.active, compare.editing, isScrubbing, setCompare]);

  return (
    <>
      <AnimatePresence>
        {compare.active && (
          <>
            <motion.div
              className="compare-caption compare-caption--a"
              data-testid="compare-caption-a"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
            >
              <span className="eyebrow">Then</span>
              <strong>{formatYear(compare.yearA)}</strong>
            </motion.div>
            <motion.div
              className="compare-caption compare-caption--b"
              data-testid="compare-caption-b"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
            >
              <span className="eyebrow">Now</span>
              <strong>{formatYear(compare.yearB)}</strong>
            </motion.div>

            <motion.section
              className="compare"
              aria-label="Compare two dates"
              data-testid="compare-panel"
              initial={reducedMotion ? { opacity: 0 } : { opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: reducedMotion ? 0.1 : 0.36, ease: [0.16, 1, 0.3, 1] }}
            >
              <header>
                <span className="eyebrow">Then vs Now</span>
                <p className="compare__anchor">{compare.anchorLabel}</p>
              </header>

              <div className="compare__handles">
                {(['A', 'B'] as const).map((side) => {
                  const key = side === 'A' ? 'yearA' : 'yearB';
                  const value = compare[key];
                  return (
                    <div
                      key={side}
                      className="compare__handle"
                      data-active={compare.editing === side || undefined}
                    >
                      <button
                        type="button"
                        className="compare__side"
                        aria-pressed={compare.editing === side}
                        data-testid={`compare-edit-${side}`}
                        onClick={() => setCompare({ editing: side })}
                      >
                        {side}
                      </button>
                      <label className="visually-hidden" htmlFor={`compare-year-${side}`}>
                        {side === 'A' ? 'Earlier date' : 'Later date'}
                      </label>
                      <YearInput
                        id={`compare-year-${side}`}
                        testId={`compare-input-${side}`}
                        value={value}
                        onCommit={(next) => setCompare({ [key]: next })}
                      />
                      <span className="compare__formatted">{formatYear(value)}</span>
                    </div>
                  );
                })}
              </div>

              <div className="compare__presets">
                {PRESETS.map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => setCompare({ yearA: preset.a, yearB: preset.b })}
                  >
                    {preset.label}
                  </button>
                ))}
              </div>

              <p className="compare__hint">
                Select a place first to centre the split on it. The two halves show city light,
                territory, routes and events at each date.
              </p>
            </motion.section>
          </>
        )}
      </AnimatePresence>
    </>
  );
}
