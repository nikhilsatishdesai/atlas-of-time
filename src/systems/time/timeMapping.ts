/**
 * The brief calls for "approximately 3200 BCE"; the earliest authored event —
 * Uruk becoming a major urban centre — is dated 3400 BCE. The instrument starts
 * there so every piece of content in the dataset is actually reachable.
 */
export const TIMELINE_START = -3400;
export const TIMELINE_END = 2026;

/**
 * Non-linear timeline weighting.
 *
 * Five millennia mapped linearly would give the last three centuries a sliver of
 * the ring while the Bronze Age got a third of it. These weights (from the
 * architecture spec) give recent, densely-authored centuries far more physical
 * travel, which is what makes scrubbing feel proportionate to content.
 */
interface Segment {
  from: number;
  to: number;
  weight: number;
}

const RAW_SEGMENTS: Segment[] = [
  { from: -3400, to: -500, weight: 0.25 },
  { from: -500, to: 1000, weight: 0.25 },
  { from: 1000, to: 1750, weight: 0.2 },
  { from: 1750, to: 1914, weight: 0.12 },
  { from: 1914, to: 1991, weight: 0.1 },
  { from: 1991, to: 2026, weight: 0.08 },
];

const TOTAL_WEIGHT = RAW_SEGMENTS.reduce((sum, s) => sum + s.weight, 0);

interface CompiledSegment extends Segment {
  tFrom: number;
  tTo: number;
}

const SEGMENTS: CompiledSegment[] = (() => {
  let acc = 0;
  return RAW_SEGMENTS.map((s) => {
    const tFrom = acc / TOTAL_WEIGHT;
    acc += s.weight;
    return { ...s, tFrom, tTo: acc / TOTAL_WEIGHT };
  });
})();

export function clampYear(year: number): number {
  if (!Number.isFinite(year)) return TIMELINE_START;
  return Math.min(TIMELINE_END, Math.max(TIMELINE_START, year));
}

/** Year -> normalised timeline position in [0, 1]. */
export function yearToT(year: number): number {
  const y = clampYear(year);
  for (const s of SEGMENTS) {
    if (y <= s.to) {
      const local = (y - s.from) / (s.to - s.from);
      return s.tFrom + local * (s.tTo - s.tFrom);
    }
  }
  return 1;
}

/** Normalised timeline position in [0, 1] -> year. */
export function tToYear(t: number): number {
  const clamped = Math.min(1, Math.max(0, Number.isFinite(t) ? t : 0));
  for (const s of SEGMENTS) {
    if (clamped <= s.tTo) {
      const local = (clamped - s.tFrom) / (s.tTo - s.tFrom);
      return s.from + local * (s.to - s.from);
    }
  }
  return TIMELINE_END;
}

/** Years covered by one unit of normalised timeline travel at this point. */
export function yearsPerT(year: number): number {
  const y = clampYear(year);
  for (const s of SEGMENTS) {
    if (y <= s.to) return (s.to - s.from) / (s.tTo - s.tFrom);
  }
  return 1;
}

/** Anchors the ring snaps toward when the user is moving slowly. */
export interface TimelineAnchor {
  year: number;
  label: string;
  major?: boolean;
}

export const TIMELINE_ANCHORS: TimelineAnchor[] = [
  { year: -3400, label: 'First cities', major: true },
  { year: -2600, label: 'Pyramids and Indus cities' },
  { year: -1750, label: 'Codified law' },
  { year: -1046, label: 'Zhou China' },
  { year: -500, label: 'Classical worlds', major: true },
  { year: -323, label: 'Hellenistic world' },
  { year: -221, label: 'Unified China' },
  { year: -130, label: 'Silk Roads open' },
  { year: 117, label: 'Roman maximum' },
  { year: 400, label: 'Gupta South Asia' },
  { year: 622, label: 'Rise of Islam', major: true },
  { year: 830, label: 'Baghdad scholarship' },
  { year: 1000, label: 'Commercial Afro-Eurasia', major: true },
  { year: 1206, label: 'Mongol expansion' },
  { year: 1347, label: 'Black Death' },
  { year: 1405, label: 'Zheng He voyages' },
  { year: 1453, label: 'Fall of Constantinople' },
  { year: 1492, label: 'Atlantic crossing', major: true },
  { year: 1521, label: 'Fall of Tenochtitlan' },
  { year: 1600, label: 'Chartered companies' },
  { year: 1757, label: 'Plassey' },
  { year: 1780, label: 'Industrial Britain', major: true },
  { year: 1791, label: 'Haitian Revolution' },
  { year: 1884, label: 'Partition of Africa' },
  { year: 1914, label: 'First World War', major: true },
  { year: 1939, label: 'Second World War' },
  { year: 1947, label: 'Indian independence' },
  { year: 1957, label: 'Ghanaian independence' },
  { year: 1989, label: 'Berlin Wall falls' },
  { year: 1991, label: 'The web goes public', major: true },
  { year: 2007, label: 'Smartphone era' },
  { year: 2026, label: 'Present', major: true },
];

/**
 * Returns the nearest anchor within `toleranceT` of the given year, measured in
 * normalised ring distance so the snap feels the same everywhere on the ring.
 */
export function nearestAnchor(year: number, toleranceT = 0.006): TimelineAnchor | undefined {
  const t = yearToT(year);
  let best: TimelineAnchor | undefined;
  let bestDist = Infinity;
  for (const anchor of TIMELINE_ANCHORS) {
    const dist = Math.abs(yearToT(anchor.year) - t);
    if (dist < bestDist) {
      bestDist = dist;
      best = anchor;
    }
  }
  return bestDist <= toleranceT ? best : undefined;
}

/** Tick marks for the ring, thinned out so dense eras do not turn into a smear. */
export interface TimelineTick {
  year: number;
  t: number;
  major: boolean;
}

export function buildTicks(): TimelineTick[] {
  const steps: Array<{ from: number; to: number; step: number; majorEvery: number }> = [
    { from: -3400, to: -1000, step: 200, majorEvery: 1000 },
    { from: -1000, to: 500, step: 100, majorEvery: 500 },
    { from: 500, to: 1500, step: 100, majorEvery: 500 },
    { from: 1500, to: 1800, step: 50, majorEvery: 100 },
    { from: 1800, to: 1950, step: 25, majorEvery: 50 },
    { from: 1950, to: 2026, step: 10, majorEvery: 50 },
  ];
  const ticks: TimelineTick[] = [];
  const seen = new Set<number>();
  for (const range of steps) {
    for (let y = range.from; y <= range.to; y += range.step) {
      if (seen.has(y)) continue;
      seen.add(y);
      ticks.push({ year: y, t: yearToT(y), major: y % range.majorEvery === 0 });
    }
  }
  return ticks.sort((a, b) => a.year - b.year);
}
