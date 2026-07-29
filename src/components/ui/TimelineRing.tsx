import { useCallback, useEffect, useMemo, useRef } from 'react';
import { useAtlasStore } from '../../state/atlasStore';
import { timeClock } from '../../systems/time/timeClock';
import {
  TIMELINE_ANCHORS,
  TIMELINE_END,
  TIMELINE_START,
  buildTicks,
  nearestAnchor,
  yearToT,
} from '../../systems/time/timeMapping';
import { formatYear, formatYearCompact } from '../../systems/time/formatYear';
import { viewState } from '../../systems/globe/viewState';
import './TimelineRing.css';

export type DialVariant = 'ring' | 'scrubber';

interface DialConfig {
  viewBox: string;
  width: number;
  height: number;
  cx: number;
  cy: number;
  radius: number;
  startDeg: number;
  sweepDeg: number;
  tickInner: number;
  tickOuter: number;
  majorOuter: number;
  labelRadius: number;
  hitWidth: number;
  normalise: (deg: number) => number;
}

const RING: DialConfig = {
  viewBox: '0 0 1000 1000',
  width: 1000,
  height: 1000,
  cx: 500,
  cy: 500,
  radius: 462,
  startDeg: 198,
  sweepDeg: -216,
  tickInner: 452,
  tickOuter: 470,
  majorOuter: 480,
  labelRadius: 500,
  hitWidth: 54,
  normalise: (deg) => (deg < -90 ? deg + 360 : deg),
};

const SCRUBBER: DialConfig = {
  viewBox: '0 0 1000 210',
  width: 1000,
  height: 210,
  cx: 500,
  cy: 2660,
  radius: 2600,
  startDeg: 259.8,
  sweepDeg: 20.4,
  tickInner: 2600,
  tickOuter: 2618,
  majorOuter: 2628,
  labelRadius: 2694,
  hitWidth: 66,
  normalise: (deg) => (deg < 0 ? deg + 360 : deg),
};

interface EraBand {
  from: number;
  to: number;
  color: string;
  label: string;
}

const ERA_BANDS: EraBand[] = [
  { from: TIMELINE_START, to: -1200, color: '#b8874a', label: 'Early urban worlds' },
  { from: -1200, to: 500, color: '#c0705f', label: 'Classical worlds' },
  { from: 500, to: 1450, color: '#5fa8a0', label: 'Connected Afro-Eurasia' },
  { from: 1450, to: 1750, color: '#7b8fb8', label: 'Oceanic connection' },
  { from: 1750, to: 1914, color: '#d09a5a', label: 'Industry and empire' },
  { from: 1914, to: 1991, color: '#c4685e', label: 'Wars and independence' },
  { from: 1991, to: TIMELINE_END, color: '#7fd4e0', label: 'The networked planet' },
];

const TICKS = buildTicks();

function pointAt(config: DialConfig, t: number, radius: number) {
  const angle = ((config.startDeg + t * config.sweepDeg) * Math.PI) / 180;
  return { x: config.cx + Math.cos(angle) * radius, y: config.cy + Math.sin(angle) * radius };
}

function arcPath(config: DialConfig, t0: number, t1: number, radius: number): string {
  const start = pointAt(config, t0, radius);
  const end = pointAt(config, t1, radius);
  const largeArc = Math.abs((t1 - t0) * config.sweepDeg) > 180 ? 1 : 0;
  const sweepFlag = config.sweepDeg > 0 ? 1 : 0;
  return `M ${start.x.toFixed(2)} ${start.y.toFixed(2)} A ${radius} ${radius} 0 ${largeArc} ${sweepFlag} ${end.x.toFixed(2)} ${end.y.toFixed(2)}`;
}

interface Sample {
  t: number;
  time: number;
}

export function TimelineRing({ variant }: { variant: DialVariant }) {
  const config = variant === 'ring' ? RING : SCRUBBER;
  const svgRef = useRef<SVGSVGElement>(null);
  const handleRef = useRef<SVGGElement>(null);
  const ghostRef = useRef<SVGGElement>(null);
  const gripRef = useRef<HTMLDivElement>(null);
  const anchorLabelRef = useRef<HTMLDivElement>(null);
  const samples = useRef<Sample[]>([]);
  const dragging = useRef(false);

  const setScrubbing = useAtlasStore((state) => state.setScrubbing);
  const markInteracted = useAtlasStore((state) => state.markInteracted);
  const guidedStatus = useAtlasStore((state) => state.guided.status);
  const reducedMotion = useAtlasStore((state) => state.reducedMotion);
  const compare = useAtlasStore((state) => state.compare);

  const railPath = useMemo(() => arcPath(config, 0, 1, config.radius), [config]);

  const eraArcs = useMemo(
    () =>
      ERA_BANDS.map((band) => ({
        ...band,
        d: arcPath(config, yearToT(band.from), yearToT(band.to), config.radius),
      })),
    [config],
  );

  const tickMarks = useMemo(
    () =>
      TICKS.map((tick) => {
        const inner = pointAt(config, tick.t, config.tickInner);
        const outer = pointAt(config, tick.t, tick.major ? config.majorOuter : config.tickOuter);
        return { ...tick, x1: inner.x, y1: inner.y, x2: outer.x, y2: outer.y };
      }),
    [config],
  );

  const majorLabels = useMemo(() => {
    const years =
      variant === 'ring'
        ? [-3000, -2000, -1000, 1, 1000, 1500, 1800, 1900, 1950, 2000]
        : [-3000, -1000, 1, 1000, 1600, 2020];
    return years
      .map((year) => ({ year, t: yearToT(year) }))
      // The foot of the ring is where the date readout sits; leave it clear.
      .filter(({ t }) => variant !== 'ring' || Math.abs(t - 0.5) > 0.15)
      .map(({ year, t }) => {
        const point = pointAt(config, t, config.labelRadius);
        // Keep the outermost labels fully inside the drawing box; "3000 BCE" is
        // wide enough to hang off the end of the scrubber otherwise.
        return { year, x: Math.min(918, Math.max(82, point.x)), y: point.y };
      });
  }, [config, variant]);

  const anchorMarks = useMemo(
    () =>
      TIMELINE_ANCHORS.filter((anchor) => anchor.major).map((anchor) => {
        const point = pointAt(config, yearToT(anchor.year), config.radius);
        return { ...anchor, ...point };
      }),
    [config],
  );

  const pointerToT = useCallback(
    (clientX: number, clientY: number): number => {
      const svg = svgRef.current;
      if (!svg) return 0;
      const rect = svg.getBoundingClientRect();
      const scale = rect.width / config.width;
      const localX = (clientX - rect.left) / scale;
      const localY = (clientY - rect.top) / scale;
      const raw = (Math.atan2(localY - config.cy, localX - config.cx) * 180) / Math.PI;
      const angle = config.normalise(raw);
      const t = (angle - config.startDeg) / config.sweepDeg;
      return Math.min(1, Math.max(0, t));
    },
    [config],
  );

  /* --------------------------------------------------------- render loop */

  useEffect(() => {
    let frame = 0;
    const anchorLabel = anchorLabelRef.current;
    const root = svgRef.current?.parentElement as HTMLElement | null;
    let lastAnchor = '';
    let lastFade = -1;

    const draw = () => {
      frame = requestAnimationFrame(draw);
      const t = timeClock.t;

      // The instrument steps back when the camera dives into the globe: at close
      // range the sphere overflows the ring, and a dial cutting across the planet
      // reads as a bug rather than a frame.
      if (root) {
        const ratio = viewState.distance / viewState.baseDistance;
        const fade = Math.max(0.06, Math.min(1, (ratio - 0.7) / 0.2));
        if (Math.abs(fade - lastFade) > 0.01) {
          lastFade = fade;
          root.style.setProperty('--dial-fade', fade.toFixed(3));
        }
      }
      const point = pointAt(config, t, config.radius);
      const angle = config.startDeg + t * config.sweepDeg;

      handleRef.current?.setAttribute(
        'transform',
        `translate(${point.x.toFixed(2)} ${point.y.toFixed(2)}) rotate(${(angle + 90).toFixed(2)})`,
      );

      const targetT = timeClock.targetT_;
      const ghost = ghostRef.current;
      if (ghost) {
        const ghostPoint = pointAt(config, targetT, config.radius);
        const ghostAngle = config.startDeg + targetT * config.sweepDeg;
        ghost.setAttribute(
          'transform',
          `translate(${ghostPoint.x.toFixed(2)} ${ghostPoint.y.toFixed(2)}) rotate(${(ghostAngle + 90).toFixed(2)})`,
        );
        ghost.style.opacity = Math.abs(targetT - t) > 0.004 ? '0.5' : '0';
      }

      const grip = gripRef.current;
      if (grip) {
        grip.style.left = `${(point.x / config.width) * 100}%`;
        grip.style.top = `${(point.y / config.height) * 100}%`;
        grip.setAttribute('aria-valuenow', String(Math.round(timeClock.year)));
        grip.setAttribute('aria-valuetext', formatYear(timeClock.year));
      }

      if (anchorLabel) {
        const anchor = nearestAnchor(timeClock.year, 0.004);
        const text = anchor ? anchor.label : '';
        if (text !== lastAnchor) {
          lastAnchor = text;
          anchorLabel.textContent = text;
          anchorLabel.style.opacity = text ? '1' : '0';
        }
        if (text) {
          anchorLabel.style.left = `${(point.x / config.width) * 100}%`;
          anchorLabel.style.top = `${(point.y / config.height) * 100}%`;
        }
      }
    };

    frame = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(frame);
  }, [config]);

  /* ---------------------------------------------------------- pointer */

  const handlePointerDown = useCallback(
    (event: React.PointerEvent<Element>) => {
      if (guidedStatus === 'running') return;
      event.preventDefault();
      (event.target as Element).setPointerCapture(event.pointerId);
      dragging.current = true;
      samples.current = [];
      setScrubbing(true);
      markInteracted();
      const t = pointerToT(event.clientX, event.clientY);
      timeClock.setTargetT(t);
      samples.current.push({ t, time: performance.now() });
    },
    [guidedStatus, markInteracted, pointerToT, setScrubbing],
  );

  const handlePointerMove = useCallback(
    (event: React.PointerEvent<Element>) => {
      if (!dragging.current) return;
      const t = pointerToT(event.clientX, event.clientY);
      timeClock.setTargetT(t);
      const now = performance.now();
      samples.current.push({ t, time: now });
      while (samples.current.length > 6) samples.current.shift();
    },
    [pointerToT],
  );

  const endDrag = useCallback(() => {
    if (!dragging.current) return;
    dragging.current = false;
    setScrubbing(false);
    const history = samples.current;
    if (history.length >= 2 && !reducedMotion) {
      const last = history[history.length - 1];
      const first = history[0];
      const seconds = (last.time - first.time) / 1000;
      const velocity = seconds > 0.008 ? (last.t - first.t) / seconds : 0;
      timeClock.applyInertia(Math.abs(velocity) > 0.03 ? velocity * 0.55 : 0);
      if (Math.abs(velocity) <= 0.03) timeClock.snapToAnchor();
    } else {
      timeClock.snapToAnchor();
    }
    samples.current = [];
  }, [reducedMotion, setScrubbing]);

  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;
    const onWheel = (event: WheelEvent) => {
      if (guidedStatus === 'running') return;
      event.preventDefault();
      markInteracted();
      const delta = (event.deltaY + event.deltaX) * 0.00035;
      timeClock.nudgeT(delta);
    };
    svg.addEventListener('wheel', onWheel, { passive: false });
    return () => svg.removeEventListener('wheel', onWheel);
  }, [guidedStatus, markInteracted]);

  const handleKeyDown = useCallback(
    (event: React.KeyboardEvent<HTMLDivElement>) => {
      const fine = event.shiftKey ? 0.2 : 1;
      let delta = 0;
      switch (event.key) {
        case 'ArrowRight':
        case 'ArrowUp':
          delta = 0.004 * fine;
          break;
        case 'ArrowLeft':
        case 'ArrowDown':
          delta = -0.004 * fine;
          break;
        case 'PageUp':
          delta = 0.04;
          break;
        case 'PageDown':
          delta = -0.04;
          break;
        case 'Home':
          event.preventDefault();
          markInteracted();
          timeClock.setTargetT(0);
          return;
        case 'End':
          event.preventDefault();
          markInteracted();
          timeClock.setTargetT(1);
          return;
        default:
          return;
      }
      event.preventDefault();
      markInteracted();
      timeClock.nudgeT(delta);
    },
    [markInteracted],
  );

  return (
    <div className="dial" data-variant={variant}>
      <svg
        ref={svgRef}
        className="dial__svg"
        viewBox={config.viewBox}
        preserveAspectRatio="xMidYMid meet"
        aria-hidden="true"
        focusable="false"
      >
        <defs>
          <linearGradient id="dial-rail" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="rgba(255,255,255,0.05)" />
            <stop offset="50%" stopColor="rgba(255,255,255,0.14)" />
            <stop offset="100%" stopColor="rgba(255,255,255,0.05)" />
          </linearGradient>
          <filter id="dial-glow" x="-120%" y="-120%" width="340%" height="340%">
            <feGaussianBlur stdDeviation="6" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        <path className="dial__rail" d={railPath} stroke="url(#dial-rail)" />

        <g className="dial__eras">
          {eraArcs.map((era) => (
            <path key={era.label} d={era.d} stroke={era.color} />
          ))}
        </g>

        <g className="dial__ticks">
          {tickMarks.map((tick) => (
            <line
              key={tick.year}
              x1={tick.x1}
              y1={tick.y1}
              x2={tick.x2}
              y2={tick.y2}
              className={tick.major ? 'dial__tick dial__tick--major' : 'dial__tick'}
            />
          ))}
        </g>

        <g className="dial__anchors">
          {anchorMarks.map((anchor) => (
            <circle key={anchor.year} cx={anchor.x} cy={anchor.y} r="3.2" />
          ))}
        </g>

        <g className="dial__labels">
          {majorLabels.map((label) => (
            // Upright rather than tangential: a dial that runs past the bottom
            // would otherwise print half its years upside down.
            <text key={label.year} x={label.x} y={label.y}>
              {formatYearCompact(label.year)}
            </text>
          ))}
        </g>

        {compare.active && (
          <g className="dial__compare">
            {(['A', 'B'] as const).map((side) => {
              const year = side === 'A' ? compare.yearA : compare.yearB;
              const t = yearToT(year);
              const point = pointAt(config, t, config.radius);
              const angle = config.startDeg + t * config.sweepDeg;
              return (
                <g
                  key={side}
                  transform={`translate(${point.x.toFixed(2)} ${point.y.toFixed(2)}) rotate(${(angle + 90).toFixed(2)})`}
                  data-active={compare.editing === side || undefined}
                >
                  <line x1="0" y1="-20" x2="0" y2="20" />
                  <text x="0" y="-28" transform="rotate(90)">
                    {side}
                  </text>
                </g>
              );
            })}
          </g>
        )}

        <g ref={ghostRef} className="dial__ghost">
          <line x1="0" y1="-14" x2="0" y2="14" />
        </g>

        <g ref={handleRef} className="dial__handle" filter="url(#dial-glow)">
          <line x1="0" y1="-26" x2="0" y2="26" />
          <polygon points="0,-34 5,-24 0,-14 -5,-24" />
          <circle cx="0" cy="0" r="2.4" />
        </g>

        <path
          className="dial__hit"
          d={railPath}
          strokeWidth={config.hitWidth}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={endDrag}
          onPointerCancel={endDrag}
          onLostPointerCapture={endDrag}
        />
      </svg>

      <div
        ref={gripRef}
        className="dial__grip"
        role="slider"
        tabIndex={0}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        onLostPointerCapture={endDrag}
        aria-label="Historical timeline"
        aria-valuemin={TIMELINE_START}
        aria-valuemax={TIMELINE_END}
        aria-valuenow={Math.round(timeClock.year)}
        aria-valuetext={formatYear(timeClock.year)}
        aria-orientation="horizontal"
        onKeyDown={handleKeyDown}
        onFocus={markInteracted}
      />

      <div ref={anchorLabelRef} className="dial__anchor-label" aria-hidden="true" />
    </div>
  );
}

