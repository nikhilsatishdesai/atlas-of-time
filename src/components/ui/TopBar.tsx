import { atlas } from '../../data/atlas';
import { useAtlasStore } from '../../state/atlasStore';

export function TopBar() {
  const muted = useAtlasStore((state) => state.muted);
  const toggleMuted = useAtlasStore((state) => state.toggleMuted);
  const setOverlay = useAtlasStore((state) => state.setOverlay);

  return (
    <header className="topbar">
      <div className="topbar__identity">
        <span className="topbar__title">{atlas.meta.title}</span>
        <span className="topbar__tagline">{atlas.meta.tagline}</span>
      </div>

      <div className="topbar__actions">
        <button
          type="button"
          onClick={toggleMuted}
          aria-pressed={!muted}
          data-testid="toggle-sound"
          title={muted ? 'Turn sound on' : 'Turn sound off'}
        >
          {muted ? 'Sound off' : 'Sound on'}
        </button>
        <button type="button" onClick={() => setOverlay('help')} data-testid="open-help">
          Help
        </button>
        <button type="button" onClick={() => setOverlay('about')} data-testid="open-about">
          About
        </button>
      </div>
    </header>
  );
}
