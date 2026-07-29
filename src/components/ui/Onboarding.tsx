import { AnimatePresence, motion } from 'framer-motion';
import { useAtlasStore } from '../../state/atlasStore';
import { ONBOARDING_STEPS } from './copy';


export function Onboarding() {
  const dismissed = useAtlasStore((state) => state.onboardingDismissed);
  const hasInteracted = useAtlasStore((state) => state.hasInteracted);
  const guidedStatus = useAtlasStore((state) => state.guided.status);
  const status = useAtlasStore((state) => state.status);
  const dismiss = useAtlasStore((state) => state.dismissOnboarding);
  const reducedMotion = useAtlasStore((state) => state.reducedMotion);

  const visible = status === 'ready' && !dismissed && !hasInteracted && guidedStatus === 'idle';

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          className="onboarding"
          data-testid="onboarding"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: reducedMotion ? 0.15 : 1.1, delay: reducedMotion ? 0 : 1.4 }}
        >
          <ol className="onboarding__list">
            {ONBOARDING_STEPS.map((step, index) => (
              <li key={step}>
                <span className="onboarding__index">{index + 1}</span>
                {step}
              </li>
            ))}
          </ol>
          <button type="button" className="onboarding__dismiss" onClick={dismiss}>
            Begin
          </button>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
