import { create } from 'zustand';
import type { HistoricalMode, Selection } from '../types/history';
import { timeClock } from '../systems/time/timeClock';

export type QualityTier = 'high' | 'balanced' | 'reduced';
export type GuidedStatus = 'idle' | 'running' | 'paused' | 'complete';
export type GuidedPhase = 'intro' | 'beat' | 'outro' | 'final';
export type OverlayPanel = 'about' | 'help' | null;
export type LoadStatus = 'loading' | 'ready' | 'error' | 'unsupported';

export interface GuidedState {
  status: GuidedStatus;
  chapterIndex: number;
  beatIndex: number;
  phase: GuidedPhase;
  /** 0..1 across the whole journey. */
  progress: number;
  elapsedMs: number;
  totalMs: number;
}

export interface CompareState {
  active: boolean;
  yearA: number;
  yearB: number;
  anchorLat: number;
  anchorLon: number;
  anchorLabel: string;
  editing: 'A' | 'B';
}

interface AtlasStore {
  status: LoadStatus;
  errorMessage: string | null;
  setStatus: (status: LoadStatus, message?: string) => void;

  mode: HistoricalMode;
  setMode: (mode: HistoricalMode) => void;

  selection: Selection | null;
  select: (selection: Selection | null) => void;
  hovered: Selection | null;
  setHovered: (selection: Selection | null) => void;

  /** Ids currently drawn on the globe, mirrored for the keyboard-accessible list. */
  visibleEventIds: string[];
  setVisibleEventIds: (ids: string[]) => void;

  isScrubbing: boolean;
  setScrubbing: (value: boolean) => void;
  /** Bumped whenever the user takes manual control, to stop the arrival drift. */
  hasInteracted: boolean;
  markInteracted: () => void;

  guided: GuidedState;
  setGuided: (patch: Partial<GuidedState>) => void;

  compare: CompareState;
  setCompare: (patch: Partial<CompareState>) => void;

  quality: QualityTier;
  setQuality: (quality: QualityTier) => void;
  reducedMotion: boolean;
  setReducedMotion: (value: boolean) => void;
  muted: boolean;
  toggleMuted: () => void;
  showLabels: boolean;
  toggleLabels: () => void;

  overlay: OverlayPanel;
  setOverlay: (overlay: OverlayPanel) => void;
  onboardingDismissed: boolean;
  dismissOnboarding: () => void;

  announcement: string;
  announce: (message: string) => void;
}

function detectReducedMotion(): boolean {
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/** Conservative first guess; the renderer refines this once it knows the GPU. */
export function detectQuality(): QualityTier {
  if (typeof window === 'undefined') return 'balanced';
  if (detectReducedMotion()) return 'reduced';
  const nav = navigator as Navigator & { deviceMemory?: number };
  const cores = nav.hardwareConcurrency ?? 4;
  const memory = nav.deviceMemory ?? 4;
  const small = Math.min(window.innerWidth, window.innerHeight) < 700;
  if (cores <= 4 || memory <= 4) return small ? 'reduced' : 'balanced';
  if (cores >= 8 && memory >= 8 && !small) return 'high';
  return 'balanced';
}

const initialReducedMotion = detectReducedMotion();
timeClock.reducedMotion = initialReducedMotion;

export const useAtlasStore = create<AtlasStore>()((set, get) => ({
  status: 'loading',
  errorMessage: null,
  setStatus: (status, message) => set({ status, errorMessage: message ?? null }),

  mode: 'civilisations',
  setMode: (mode) => {
    if (get().mode === mode) return;
    set({ mode });
  },

  selection: null,
  select: (selection) => set({ selection }),
  hovered: null,
  setHovered: (hovered) => set({ hovered }),

  visibleEventIds: [],
  setVisibleEventIds: (visibleEventIds) => set({ visibleEventIds }),

  isScrubbing: false,
  setScrubbing: (value) => {
    timeClock.isDragging = value;
    set({ isScrubbing: value });
  },
  hasInteracted: false,
  markInteracted: () => {
    if (!get().hasInteracted) set({ hasInteracted: true });
  },

  guided: {
    status: 'idle',
    chapterIndex: 0,
    beatIndex: 0,
    phase: 'intro',
    progress: 0,
    elapsedMs: 0,
    totalMs: 0,
  },
  setGuided: (patch) => set((state) => ({ guided: { ...state.guided, ...patch } })),

  compare: {
    active: false,
    yearA: 1500,
    yearB: 2026,
    anchorLat: 41.01,
    anchorLon: 28.97,
    anchorLabel: 'Constantinople / Istanbul',
    editing: 'A',
  },
  setCompare: (patch) => set((state) => ({ compare: { ...state.compare, ...patch } })),

  quality: detectQuality(),
  setQuality: (quality) => set({ quality }),
  reducedMotion: initialReducedMotion,
  setReducedMotion: (value) => {
    timeClock.reducedMotion = value;
    set({ reducedMotion: value });
  },
  muted: true,
  toggleMuted: () => set((state) => ({ muted: !state.muted })),
  showLabels: true,
  toggleLabels: () => set((state) => ({ showLabels: !state.showLabels })),

  overlay: null,
  setOverlay: (overlay) => set({ overlay }),
  onboardingDismissed: false,
  dismissOnboarding: () => set({ onboardingDismissed: true }),

  announcement: '',
  announce: (announcement) => set({ announcement }),
}));
