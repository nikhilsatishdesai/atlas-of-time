import { useEffect, useMemo } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { useAtlasStore } from '../../state/atlasStore';
import { announcementFor, describeSelection } from '../../systems/describe';
import { MODE_HEX } from '../../systems/globe/markerStyle';
import { MODE_LABELS } from './copy';
import { timeClock } from '../../systems/time/timeClock';
import { eventById } from '../../data/atlas';

export function ContextPanel() {
  const selection = useAtlasStore((state) => state.selection);
  const select = useAtlasStore((state) => state.select);
  const announce = useAtlasStore((state) => state.announce);
  const guidedStatus = useAtlasStore((state) => state.guided.status);
  const reducedMotion = useAtlasStore((state) => state.reducedMotion);

  const model = useMemo(() => describeSelection(selection), [selection]);
  const open = Boolean(model) && guidedStatus !== 'running';

  useEffect(() => {
    announce(announcementFor(model));
  }, [model, announce]);

  return (
    <AnimatePresence>
      {open && model && (
        <motion.aside
          key={model.id}
          className="panel"
          data-testid="context-panel"
          aria-label={`Details: ${model.title}`}
          initial={reducedMotion ? { opacity: 0 } : { opacity: 0, x: 26 }}
          animate={reducedMotion ? { opacity: 1 } : { opacity: 1, x: 0 }}
          exit={reducedMotion ? { opacity: 0 } : { opacity: 0, x: 26 }}
          transition={{ duration: reducedMotion ? 0.12 : 0.42, ease: [0.16, 1, 0.3, 1] }}
        >
          <header className="panel__head">
            <div className="panel__kind">
              {model.mode && (
                <span
                  className="panel__swatch"
                  style={{ background: MODE_HEX[model.mode] }}
                  aria-hidden="true"
                />
              )}
              <span className="eyebrow">
                {model.kind === 'event'
                  ? `Event · ${model.mode ? MODE_LABELS[model.mode] : ''}`
                  : model.kind === 'city'
                    ? 'City'
                    : model.kind === 'entity'
                      ? 'Formation'
                      : 'Network'}
              </span>
            </div>
            <button
              type="button"
              className="panel__close"
              onClick={() => select(null)}
              aria-label="Close details"
              data-testid="close-panel"
            >
              ✕
            </button>
          </header>

          <h2 className="panel__title">{model.title}</h2>
          <p className="panel__meta">
            <span data-testid="panel-date">{model.dateLabel}</span>
            <span className="panel__dot" aria-hidden="true">
              ·
            </span>
            <span>{model.region}</span>
          </p>

          <hr className="hairline" />

          <p className="panel__summary">{model.summary}</p>

          <h3 className="panel__subhead">Why it matters</h3>
          <p className="panel__body">{model.significance}</p>

          {model.related.length > 0 && (
            <>
              <h3 className="panel__subhead">Connected</h3>
              <ul className="panel__related">
                {model.related.map((link) => (
                  <li key={`${link.selection.kind}-${link.selection.id}`}>
                    <button
                      type="button"
                      onClick={() => {
                        if (link.selection.kind === 'event') {
                          const event = eventById.get(link.selection.id);
                          if (event) timeClock.setTargetYear(event.year);
                        }
                        select(link.selection);
                      }}
                    >
                      <span className="panel__related-title">{link.title}</span>
                      <span className="panel__related-note">{link.note}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </>
          )}

          {model.accuracyLabel && (
            <p className="panel__accuracy" data-testid="accuracy-label">
              {model.accuracyLabel}
            </p>
          )}
        </motion.aside>
      )}
    </AnimatePresence>
  );
}
