import { useCallback, useEffect, useMemo, useState } from 'react';
import { Canvas } from '@react-three/fiber';
import { NoToneMapping, type Texture } from 'three';
import { CameraRig } from './globe/CameraRig';
import { CityLayer } from './globe/CityLayer';
import { CompareSeam } from './globe/CompareSeam';
import { Earth } from './globe/Earth';
import { EventLayer } from './globe/EventLayer';
import { ConflictPulses, IdeaFields } from './globe/IdeaFields';
import { LandOutlines } from './globe/LandOutlines';
import { OrbitalTraces } from './globe/OrbitalTraces';
import { RouteLayer } from './globe/RouteLayer';
import { Starfield } from './globe/Starfield';
import { TerritoryLayer } from './globe/TerritoryLayer';
import { atlas, cityById, eventById } from '../data/atlas';
import { useAtlasStore } from '../state/atlasStore';
import { QUALITY_SETTINGS, type QualitySettings } from '../systems/globe/quality';
import { cameraDirector } from '../systems/camera/cameraDirector';
import type { WorldGeometry } from '../systems/geo/countries';
import { timeClock } from '../systems/time/timeClock';
import { MAX_EVENT_MARKERS } from '../systems/selectors';
import type { HistoricalMode, Selection } from '../types/history';


interface LayerStackProps {
  world: WorldGeometry;
  landMask: Texture;
  settings: QualitySettings;
  mode: HistoricalMode;
  getYear: () => number;
  splitSign: number;
  /** Publishes map labels for this half. */
  primary: boolean;
  /** Mirrors the visible marker set into the store for the DOM signal list. */
  reportVisible: boolean;
  selection: Selection | null;
  hovered: Selection | null;
  showLabels: boolean;
  onSelect: (selection: Selection) => void;
  onHover: (selection: Selection | null) => void;
}

function LayerStack({
  world,
  landMask,
  settings,
  mode,
  getYear,
  splitSign,
  primary,
  reportVisible,
  selection,
  hovered,
  showLabels,
  onSelect,
  onHover,
}: LayerStackProps) {
  const setVisibleEventIds = useAtlasStore((state) => state.setVisibleEventIds);

  return (
    <group>
      <LandOutlines
        coastline={world.coastline}
        borders={world.borders}
        splitSign={splitSign}
        getYear={getYear}
      />
      <TerritoryLayer
        world={world}
        entities={atlas.entities}
        mode={mode}
        getYear={getYear}
        splitSign={splitSign}
        textureSize={settings.territoryTexture}
      />
      <IdeaFields
        ideas={atlas.ideas}
        mode={mode}
        getYear={getYear}
        landMask={landMask}
        splitSign={splitSign}
      />
      <ConflictPulses
        events={atlas.events}
        mode={mode}
        getYear={getYear}
        landMask={landMask}
        splitSign={splitSign}
      />
      <RouteLayer
        routes={atlas.routes}
        mode={mode}
        getYear={getYear}
        splitSign={splitSign}
        selection={selection}
        hovered={hovered}
        particlesPerRoute={settings.particlesPerRoute}
        maxRoutes={settings.maxRoutes}
        onSelect={onSelect}
        onHover={onHover}
      />
      <OrbitalTraces getYear={getYear} splitSign={splitSign} />
      <CityLayer
        cities={atlas.cities}
        mode={mode}
        getYear={getYear}
        splitSign={splitSign}
        selection={selection}
        hovered={hovered}
        showLabels={showLabels}
        publishLabels={primary}
        onSelect={onSelect}
        onHover={onHover}
        maxInstances={settings.maxCities}
      />
      <EventLayer
        events={atlas.events}
        mode={mode}
        getYear={getYear}
        splitSign={splitSign}
        selection={selection}
        hovered={hovered}
        showLabels={showLabels}
        publishLabels={primary}
        onSelect={onSelect}
        onHover={onHover}
        onVisibleChange={reportVisible ? setVisibleEventIds : undefined}
        maxInstances={MAX_EVENT_MARKERS}
      />
    </group>
  );
}

interface SceneProps {
  world: WorldGeometry;
  landMask: Texture;
}

function Scene({ world, landMask }: SceneProps) {
  const quality = useAtlasStore((state) => state.quality);
  const mode = useAtlasStore((state) => state.mode);
  const selection = useAtlasStore((state) => state.selection);
  const hovered = useAtlasStore((state) => state.hovered);
  const showLabels = useAtlasStore((state) => state.showLabels);
  const reducedMotion = useAtlasStore((state) => state.reducedMotion);
  const hasInteracted = useAtlasStore((state) => state.hasInteracted);
  const guidedStatus = useAtlasStore((state) => state.guided.status);
  const compare = useAtlasStore((state) => state.compare);
  const select = useAtlasStore((state) => state.select);
  const setHovered = useAtlasStore((state) => state.setHovered);
  const markInteracted = useAtlasStore((state) => state.markInteracted);

  const settings = QUALITY_SETTINGS[quality];

  const liveYear = useCallback(() => timeClock.year, []);
  const yearA = useCallback(() => compare.yearA, [compare.yearA]);
  const yearB = useCallback(() => compare.yearB, [compare.yearB]);

  // Selecting anything on the globe brings the camera round to it. Guided mode
  // owns the camera itself, so it is left alone.
  useEffect(() => {
    if (!selection || guidedStatus === 'running') return;
    const target =
      selection.kind === 'event'
        ? eventById.get(selection.id)
        : selection.kind === 'city'
          ? cityById.get(selection.id)
          : undefined;
    if (!target) return;
    cameraDirector.flyTo({
      lat: target.lat,
      lon: target.lon,
      distance: cameraDirector.defaultDistance * 0.88,
      durationMs: 1700,
    });
  }, [selection, guidedStatus]);

  const handleSelect = useCallback(
    (next: Selection) => {
      markInteracted();
      select(next);
    },
    [markInteracted, select],
  );

  const handleHover = useCallback((next: Selection | null) => setHovered(next), [setHovered]);

  return (
    <>
      <CameraRig
        autoDrift={!hasInteracted && guidedStatus === 'idle'}
        reducedMotion={reducedMotion}
        compareActive={compare.active}
        onUserInteract={markInteracted}
      />
      <Starfield count={settings.stars} />
      <Earth landMask={landMask} segments={settings.segments} getYear={liveYear} />

      {compare.active ? (
        <>
          <LayerStack
            world={world}
            landMask={landMask}
            settings={settings}
            mode={mode}
            getYear={yearA}
            splitSign={-1}
            primary
            reportVisible
            selection={selection}
            hovered={hovered}
            showLabels={showLabels}
            onSelect={handleSelect}
            onHover={handleHover}
          />
          <LayerStack
            world={world}
            landMask={landMask}
            settings={settings}
            mode={mode}
            getYear={yearB}
            splitSign={1}
            primary
            reportVisible={false}
            selection={selection}
            hovered={hovered}
            showLabels={showLabels}
            onSelect={handleSelect}
            onHover={handleHover}
          />
        </>
      ) : (
        <LayerStack
          world={world}
          landMask={landMask}
          settings={settings}
          mode={mode}
          getYear={liveYear}
          splitSign={0}
          primary
          reportVisible
          selection={selection}
          hovered={hovered}
          showLabels={showLabels}
          onSelect={handleSelect}
          onHover={handleHover}
        />
      )}

      <CompareSeam active={compare.active} />
    </>
  );
}

export function GlobeCanvas({ world, landMask }: SceneProps) {
  const quality = useAtlasStore((state) => state.quality);
  const settings = QUALITY_SETTINGS[quality];
  const [visible, setVisible] = useState(() => !document.hidden);

  // Suspending the loop while the tab is hidden keeps a background globe from
  // burning a laptop battery.
  useEffect(() => {
    const handler = () => setVisible(!document.hidden);
    document.addEventListener('visibilitychange', handler);
    return () => document.removeEventListener('visibilitychange', handler);
  }, []);

  const cameraConfig = useMemo(() => ({ fov: 32, near: 0.08, far: 160, position: [0, 0, 3.4] as [number, number, number] }), []);

  return (
    <Canvas
      className="globe-canvas"
      dpr={settings.dpr}
      camera={cameraConfig}
      frameloop={visible ? 'always' : 'never'}
      gl={{
        antialias: settings.antialias,
        alpha: false,
        powerPreference: 'high-performance',
        stencil: false,
        depth: true,
      }}
      onCreated={({ gl }) => {
        gl.setClearColor('#05070a', 1);
        gl.toneMapping = NoToneMapping;
      }}
    >
      <Scene world={world} landMask={landMask} />
    </Canvas>
  );
}
