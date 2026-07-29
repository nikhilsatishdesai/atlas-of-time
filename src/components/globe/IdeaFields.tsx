import { useMemo, useRef } from 'react';
import { Color, type Texture } from 'three';
import { SurfaceFields, type SurfaceField } from './SurfaceFields';
import { latLonToVec3, kmToRadians } from '../../systems/geo/sphere';
import { eventPresence, ideaYouth, visibleIdeas } from '../../systems/selectors';
import { phaseFromId } from '../../systems/globe/markerStyle';
import type { HistoricalEvent, HistoricalMode, IdeaDiffusion } from '../../types/history';

interface IdeaFieldsProps {
  ideas: IdeaDiffusion[];
  mode: HistoricalMode;
  getYear: () => number;
  landMask: Texture;
  splitSign: number;
}

export function IdeaFields({ ideas, mode, getYear, landMask, splitSign }: IdeaFieldsProps) {
  const colorCache = useMemo(() => new Map<string, Color>(), []);

  const update = useMemo(
    () => (slots: SurfaceField[]) => {
      const year = getYear();
      const active = visibleIdeas(ideas, year, mode);
      let used = 0;
      for (const { idea, radiusKm, strength } of active) {
        if (used >= slots.length) break;
        const slot = slots[used];
        latLonToVec3(idea.lat, idea.lon, 1, slot.origin);
        slot.radius = kmToRadians(radiusKm);
        // A young front is tight and bright; an old one has diffused into a haze.
        slot.front = Math.max(0.01, Math.min(0.042, slot.radius * 0.085));
        const youth = ideaYouth(idea, year);
        slot.strength = strength * (0.3 + youth * 0.7);
        slot.fill = 0.03 + youth * 0.09;
        let color = colorCache.get(idea.id);
        if (!color) {
          color = new Color(idea.color);
          colorCache.set(idea.id, color);
        }
        slot.color.copy(color);
        used++;
      }
      return used;
    },
    [ideas, mode, getYear, colorCache],
  );

  return (
    <SurfaceFields
      update={update}
      landMask={landMask}
      radius={1.0075}
      splitSign={splitSign}
      intensity={mode === 'ideas' ? 0.62 : 0.5}
      landBias={0.22}
    />
  );
}

interface ConflictPulsesProps {
  events: HistoricalEvent[];
  mode: HistoricalMode;
  getYear: () => number;
  landMask: Texture;
  splitSign: number;
}

const CONFLICT_COLOR = new Color('#e0796c');

/**
 * Conflict reads as an expanding pressure wave rather than an explosion: the
 * front travels out from the event, dims as it goes, and repeats. The visual
 * spec is explicit about avoiding game-like effects and rationing red.
 */
export function ConflictPulses({ events, mode, getYear, landMask, splitSign }: ConflictPulsesProps) {
  const elapsed = useRef(0);

  const conflicts = useMemo(() => events.filter((event) => event.category === 'conflict'), [events]);

  const update = useMemo(
    () => (slots: SurfaceField[]) => {
      elapsed.current += 1 / 60;
      const year = getYear();
      let used = 0;
      for (const event of conflicts) {
        if (used >= slots.length) break;
        const presence = eventPresence(event, year);
        if (presence <= 0.05) continue;
        const cycle = (elapsed.current * 0.2 + phaseFromId(event.id)) % 1;
        const slot = slots[used];
        latLonToVec3(event.lat, event.lon, 1, slot.origin);
        slot.radius = 0.012 + cycle * 0.34;
        slot.front = 0.016 + cycle * 0.03;
        slot.strength = presence * Math.pow(1 - cycle, 1.5) * (mode === 'conflict' ? 0.95 : 0.26);
        slot.fill = 0;
        slot.color.copy(CONFLICT_COLOR);
        used++;
      }
      return used;
    },
    [conflicts, getYear, mode],
  );

  return (
    <SurfaceFields
      update={update}
      landMask={landMask}
      radius={1.011}
      splitSign={splitSign}
      intensity={1}
      landBias={0.7}
    />
  );
}
