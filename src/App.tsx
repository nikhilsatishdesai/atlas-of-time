import { useEffect, useState } from 'react';
import { ExperienceShell } from './components/ExperienceShell';
import { LoadingVeil } from './components/ui/LoadingVeil';
import { WebGLFallback } from './components/ui/WebGLFallback';
import { useAtlasStore } from './state/atlasStore';
import { loadWorldGeometry, type WorldGeometry } from './systems/geo/countries';
import { buildLandMaskTexture } from './systems/territory/TerritoryPainter';
import { installTestHook } from './systems/testHook';
import { hasWebGL } from './systems/webgl';
import type { CanvasTexture } from 'three';

interface Resources {
  world: WorldGeometry;
  landMask: CanvasTexture;
}

const TOPOLOGY_URL = `${import.meta.env.BASE_URL}data/countries-50m.json`;

export default function App() {
  const status = useAtlasStore((state) => state.status);
  const setStatus = useAtlasStore((state) => state.setStatus);
  const quality = useAtlasStore((state) => state.quality);
  const [resources, setResources] = useState<Resources | null>(null);

  useEffect(() => installTestHook(), []);

  useEffect(() => {
    if (!hasWebGL()) {
      setStatus('unsupported');
      return;
    }

    const controller = new AbortController();
    let disposed = false;

    (async () => {
      try {
        const world = await loadWorldGeometry(TOPOLOGY_URL, controller.signal);
        if (disposed) return;
        const landMask = buildLandMaskTexture(world, quality === 'reduced' ? 1024 : 2048);
        setResources({ world, landMask });
        setStatus('ready');
      } catch (error) {
        if (disposed || controller.signal.aborted) return;
        console.error('[atlas] failed to prepare the world', error);
        setStatus(
          'error',
          'The country outlines could not be loaded. Check your connection and reload.',
        );
      }
    })();

    return () => {
      disposed = true;
      controller.abort();
    };
    // Quality only seeds the initial texture size; changing it later must not
    // re-download and re-mesh the whole planet.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [setStatus]);

  if (status === 'unsupported') {
    return <WebGLFallback />;
  }

  if (!resources) {
    return <LoadingVeil />;
  }

  return <ExperienceShell world={resources.world} landMask={resources.landMask} />;
}
