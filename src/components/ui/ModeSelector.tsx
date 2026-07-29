import { useAtlasStore } from '../../state/atlasStore';
import { MODE_HEX } from '../../systems/globe/markerStyle';
import { HISTORICAL_MODES } from '../../types/history';
import { MODE_DESCRIPTIONS, MODE_LABELS } from './copy';


export function ModeSelector() {
  const mode = useAtlasStore((state) => state.mode);
  const setMode = useAtlasStore((state) => state.setMode);
  const markInteracted = useAtlasStore((state) => state.markInteracted);
  const guidedStatus = useAtlasStore((state) => state.guided.status);

  return (
    <div
      className="modes"
      role="group"
      aria-label="Historical lens"
      data-testid="mode-selector"
      data-locked={guidedStatus === 'running' || undefined}
    >
      {HISTORICAL_MODES.map((candidate) => {
        const active = candidate === mode;
        return (
          <button
            key={candidate}
            type="button"
            className="modes__item"
            aria-pressed={active}
            data-testid={`mode-${candidate}`}
            title={MODE_DESCRIPTIONS[candidate]}
            onClick={() => {
              markInteracted();
              setMode(candidate);
            }}
          >
            <span
              className="modes__dot"
              style={{ background: active ? MODE_HEX[candidate] : 'transparent', borderColor: MODE_HEX[candidate] }}
              aria-hidden="true"
            />
            <span className="modes__label">{MODE_LABELS[candidate]}</span>
          </button>
        );
      })}
    </div>
  );
}
