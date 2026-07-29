import { AnimatePresence, motion } from 'framer-motion';
import { atlas } from '../../data/atlas';
import { useAtlasStore } from '../../state/atlasStore';

export function LoadingVeil() {
  const status = useAtlasStore((state) => state.status);
  const errorMessage = useAtlasStore((state) => state.errorMessage);
  const reducedMotion = useAtlasStore((state) => state.reducedMotion);
  const visible = status === 'loading' || status === 'error';

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          className="veil"
          data-testid="loading-veil"
          initial={{ opacity: 1 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: reducedMotion ? 0.15 : 1.2, ease: 'easeInOut' }}
          role="status"
          aria-live="polite"
        >
          <div className="veil__inner">
            <h1 className="veil__title">{atlas.meta.title}</h1>
            <p className="veil__tagline">{atlas.meta.tagline}</p>
            {status === 'error' ? (
              <p className="veil__error">
                {errorMessage ?? 'Something went wrong while preparing the world.'}
              </p>
            ) : (
              <div className="veil__bar" aria-hidden="true">
                <span />
              </div>
            )}
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
