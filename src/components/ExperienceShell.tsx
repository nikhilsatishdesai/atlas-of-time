import { useEffect, useRef } from 'react';
import { GlobeCanvas } from './GlobeCanvas';
import { AboutPanel } from './ui/AboutPanel';
import { ComparePanel, CompareToggle } from './ui/ComparePanel';
import { ContextPanel } from './ui/ContextPanel';
import { DateReadout } from './ui/DateReadout';
import { GuidedJourney } from './ui/GuidedJourney';
import { LabelOverlay } from './ui/LabelOverlay';
import { LoadingVeil } from './ui/LoadingVeil';
import { ModeSelector } from './ui/ModeSelector';
import { Onboarding } from './ui/Onboarding';
import { SignalList } from './ui/SignalList';
import { TimelineRing } from './ui/TimelineRing';
import { TopBar } from './ui/TopBar';
import { useMediaQuery } from '../hooks/useMediaQuery';
import { useAtlasStore } from '../state/atlasStore';
import { audioEngine } from '../systems/audio/audioEngine';
import { guidedRunner } from '../systems/guided/guidedRunner';
import { timeClock } from '../systems/time/timeClock';
import type { WorldGeometry } from '../systems/geo/countries';
import type { Texture } from 'three';
import './ExperienceShell.css';

interface ExperienceShellProps {
  world: WorldGeometry;
  landMask: Texture;
}

export function ExperienceShell({ world, landMask }: ExperienceShellProps) {
  const narrow = useMediaQuery('(max-width: 900px)');
  const selection = useAtlasStore((state) => state.selection);
  const select = useAtlasStore((state) => state.select);
  const overlay = useAtlasStore((state) => state.overlay);
  const setOverlay = useAtlasStore((state) => state.setOverlay);
  const muted = useAtlasStore((state) => state.muted);
  const guidedStatus = useAtlasStore((state) => state.guided.status);
  const announcement = useAtlasStore((state) => state.announcement);
  const setReducedMotion = useAtlasStore((state) => state.setReducedMotion);

  const panelOpen = Boolean(selection) && guidedStatus !== 'running';
  const lastYear = useRef(timeClock.t);

  /* One loop drives the timeline, the guided state machine and scrub audio. */
  useEffect(() => {
    let frame = 0;
    let last = performance.now();

    const step = (now: number) => {
      frame = requestAnimationFrame(step);
      const delta = Math.min(64, now - last);
      last = now;
      if (document.hidden) return;

      guidedRunner.tick(delta);
      timeClock.tick(delta / 1000);

      const travelled = Math.abs(timeClock.t - lastYear.current);
      lastYear.current = timeClock.t;
      audioEngine.scrub(delta, (travelled / (delta / 1000)) * 7);
    };

    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, []);

  useEffect(() => {
    if (muted) audioEngine.disable();
    else void audioEngine.enable();
  }, [muted]);

  useEffect(() => {
    if (!window.matchMedia) return;
    const list = window.matchMedia('(prefers-reduced-motion: reduce)');
    const handler = (event: MediaQueryListEvent) => setReducedMotion(event.matches);
    list.addEventListener('change', handler);
    return () => list.removeEventListener('change', handler);
  }, [setReducedMotion]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        if (overlay) setOverlay(null);
        else if (selection) select(null);
        return;
      }
      const target = event.target as HTMLElement | null;
      if (target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) return;
      if (event.key === ' ' && guidedStatus !== 'idle') {
        event.preventDefault();
        if (guidedStatus === 'running') guidedRunner.pause();
        else if (guidedStatus === 'paused') guidedRunner.resume();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [guidedStatus, overlay, selection, select, setOverlay]);

  return (
    <div className="shell" data-panel-open={panelOpen || undefined} data-guided={guidedStatus}>
      <div className="stage">
        <GlobeCanvas world={world} landMask={landMask} />
        <LabelOverlay />
        {/* The ring is concentric with the globe and rides the stage transform;
            the mobile scrubber is anchored to the viewport instead. */}
        {!narrow && <TimelineRing variant="ring" />}
      </div>

      {narrow && <TimelineRing variant="scrubber" />}

      <TopBar />
      <SignalList />
      <ContextPanel />

      <div className="dock">
        <DateReadout />
        <div className="dock__row">
          <ModeSelector />
          <CompareToggle />
        </div>
      </div>

      <ComparePanel />

      <div className="journey-slot">
        <GuidedJourney />
      </div>

      <Onboarding />
      <AboutPanel />
      <LoadingVeil />

      <p className="visually-hidden" role="status" aria-live="polite" data-testid="live-region">
        {announcement}
      </p>
    </div>
  );
}
