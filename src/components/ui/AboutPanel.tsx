import { useEffect, useRef } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { atlas, atlasIssues } from '../../data/atlas';
import { useAtlasStore, type QualityTier } from '../../state/atlasStore';
import { ONBOARDING_STEPS } from './copy';

const QUALITY_LABELS: Record<QualityTier, string> = {
  high: 'High',
  balanced: 'Balanced',
  reduced: 'Reduced',
};

export function AboutPanel() {
  const overlay = useAtlasStore((state) => state.overlay);
  const setOverlay = useAtlasStore((state) => state.setOverlay);
  const quality = useAtlasStore((state) => state.quality);
  const setQuality = useAtlasStore((state) => state.setQuality);
  const reducedMotion = useAtlasStore((state) => state.reducedMotion);
  const setReducedMotion = useAtlasStore((state) => state.setReducedMotion);
  const showLabels = useAtlasStore((state) => state.showLabels);
  const toggleLabels = useAtlasStore((state) => state.toggleLabels);
  const closeRef = useRef<HTMLButtonElement>(null);

  const open = overlay !== null;

  useEffect(() => {
    if (!open) return;
    closeRef.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOverlay(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, setOverlay]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="overlay"
          role="dialog"
          aria-modal="true"
          aria-label={overlay === 'about' ? 'About Atlas of Time' : 'Help and settings'}
          data-testid="about-panel"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: reducedMotion ? 0.1 : 0.34 }}
        >
          <div className="overlay__scrim" onClick={() => setOverlay(null)} />
          <motion.div
            className="overlay__sheet"
            initial={reducedMotion ? { opacity: 0 } : { opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reducedMotion ? { opacity: 0 } : { opacity: 0, y: 14 }}
            transition={{ duration: reducedMotion ? 0.1 : 0.42, ease: [0.16, 1, 0.3, 1] }}
          >
            <header className="overlay__head">
              <div>
                <span className="eyebrow">Atlas of Time</span>
                <h2>{overlay === 'about' ? 'About this atlas' : 'Help and settings'}</h2>
              </div>
              <button
                ref={closeRef}
                type="button"
                onClick={() => setOverlay(null)}
                aria-label="Close"
                className="overlay__close"
                data-testid="close-about"
              >
                ✕
              </button>
            </header>

            {overlay === 'help' && (
              <section className="overlay__section">
                <h3>Getting around</h3>
                <ol className="overlay__steps">
                  {ONBOARDING_STEPS.map((step) => (
                    <li key={step}>{step}</li>
                  ))}
                </ol>
                <h3>Keyboard</h3>
                <dl className="overlay__keys">
                  <dt>Tab</dt>
                  <dd>Move between the timeline, lenses and signals</dd>
                  <dt>← →</dt>
                  <dd>Move through time when the timeline is focused</dd>
                  <dt>Page Up / Down</dt>
                  <dd>Jump by a longer span</dd>
                  <dt>Home / End</dt>
                  <dd>3200 BCE / 2026</dd>
                  <dt>Esc</dt>
                  <dd>Close panels and clear the selection</dd>
                </dl>
              </section>
            )}

            <section className="overlay__section">
              <h3>Settings</h3>
              <div className="overlay__setting">
                <span>Visual quality</span>
                <div className="overlay__choices" role="group" aria-label="Visual quality">
                  {(Object.keys(QUALITY_LABELS) as QualityTier[]).map((tier) => (
                    <button
                      key={tier}
                      type="button"
                      aria-pressed={quality === tier}
                      onClick={() => setQuality(tier)}
                      data-testid={`quality-${tier}`}
                    >
                      {QUALITY_LABELS[tier]}
                    </button>
                  ))}
                </div>
              </div>
              <div className="overlay__setting">
                <span>Reduced motion</span>
                <button
                  type="button"
                  role="switch"
                  aria-checked={reducedMotion}
                  onClick={() => setReducedMotion(!reducedMotion)}
                  className="overlay__switch"
                  data-testid="toggle-reduced-motion"
                >
                  {reducedMotion ? 'On' : 'Off'}
                </button>
              </div>
              <div className="overlay__setting">
                <span>Map labels</span>
                <button
                  type="button"
                  role="switch"
                  aria-checked={showLabels}
                  onClick={toggleLabels}
                  className="overlay__switch"
                  data-testid="toggle-labels"
                >
                  {showLabels ? 'On' : 'Off'}
                </button>
              </div>
            </section>

            <section className="overlay__section">
              <h3>How to read this</h3>
              <p className="overlay__disclaimer" data-testid="disclaimer">
                {atlas.meta.disclaimer}
              </p>
              <p>
                Territorial overlays are built from modern country outlines or soft influence
                fields. They stand for approximate reach, not surveyed borders, and several of the
                formations shown never had a single continuous frontier at all. Routes are drawn as
                single strands where the reality was a shifting bundle of paths, ports and
                intermediaries.
              </p>
              <p>
                Conquest, enslavement, forced labour and genocide are named as such throughout.
                Global integration was not a gift, and it did not follow one road.
              </p>
            </section>

            <section className="overlay__section">
              <h3>Contents</h3>
              <ul className="overlay__stats">
                <li>
                  <strong>{atlas.chapters.length}</strong> guided chapters
                </li>
                <li>
                  <strong>{atlas.entities.length}</strong> formations
                </li>
                <li>
                  <strong>{atlas.events.length}</strong> events
                </li>
                <li>
                  <strong>{atlas.cities.length}</strong> cities
                </li>
                <li>
                  <strong>{atlas.routes.length}</strong> networks
                </li>
                <li>
                  <strong>{atlas.ideas.length}</strong> diffusions
                </li>
              </ul>
              {atlasIssues.length > 0 && (
                <p className="overlay__issues">
                  {atlasIssues.length} content {atlasIssues.length === 1 ? 'entry was' : 'entries were'}{' '}
                  skipped as invalid and are not shown.
                </p>
              )}
            </section>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
