# ATLAS OF TIME — Data Model and Content Rules

## 1. Design goal

Historical content must be stored separately from rendering logic. The application should be able to add, remove, or revise events without changing core Three.js code.

## 2. Recommended folder structure

```text
src/
  data/
    atlas.seed.json
    events.ts
    entities.ts
    cities.ts
    routes.ts
    chapters.ts
    snapshots.ts
  types/
    history.ts
  systems/
    timeline/
    globe/
    camera/
    audio/
```

## 3. Core TypeScript types

```ts
export type HistoricalMode =
  | 'civilisations'
  | 'trade'
  | 'conflict'
  | 'ideas'
  | 'humanity';

export interface HistoricalEvent {
  id: string;
  title: string;
  year: number;
  endYear?: number;
  lat: number;
  lon: number;
  region: string;
  category: HistoricalMode;
  chapterId: string;
  summary: string;
  significance: string;
  visualCue: 'pulse' | 'wave' | 'route' | 'glow' | 'fracture';
  relatedEntityIds: string[];
  accuracyLabel?: string;
}

export interface HistoricalEntity {
  id: string;
  name: string;
  startYear: number;
  endYear: number;
  region: string;
  palette: string[];
  anchorLat: number;
  anchorLon: number;
  summary: string;
  modeTags: HistoricalMode[];
  countryCodeMasks?: EntityMaskSnapshot[];
}

export interface EntityMaskSnapshot {
  year: number;
  countryCodes: string[];
  opacity?: number;
  note?: string;
}

export interface HistoricalCity {
  id: string;
  name: string;
  lat: number;
  lon: number;
  startYear: number;
  endYear?: number;
  importance: 1 | 2 | 3 | 4 | 5;
  chapterIds: string[];
}

export interface HistoricalRoute {
  id: string;
  name: string;
  startYear: number;
  endYear: number;
  category: 'trade' | 'migration' | 'ideas' | 'conflict' | 'technology';
  points: Array<{ lat: number; lon: number }>;
  summary: string;
  intensity: number;
  accuracyLabel?: string;
}

export interface GuidedChapter {
  id: string;
  order: number;
  title: string;
  startYear: number;
  endYear: number;
  narration: string;
  focusEventIds: string[];
  cameraBeats: CameraBeat[];
}

export interface CameraBeat {
  lat: number;
  lon: number;
  distance: number;
  durationMs: number;
  holdMs: number;
}
```

## 4. Time representation

Use signed integer years:

- `-3200` = 3200 BCE
- `-500` = 500 BCE
- `117` = 117 CE
- `2026` = 2026 CE

There is no year zero in display formatting. Internally, continuous interpolation may pass through zero, but the UI formatter must skip it.

## 5. Snapshot strategy

Use eight major visual snapshots for territorial and density layers:

1. 3000 BCE
2. 500 BCE
3. 200 CE
4. 1000 CE
5. 1500 CE
6. 1800 CE
7. 1945 CE
8. 2026 CE

Events and routes can exist between snapshots. Territory layers should crossfade and grow between the nearest surrounding snapshots.

## 6. Historical territory strategy

Exact historical border reconstruction is outside the scope of V1.

Use one or more of these techniques:

1. **Modern-country masks:** colour selected modern-country polygons as an approximate historical influence area.
2. **Stylised spherical polygons:** author a limited number of broad region shapes from latitude/longitude control points.
3. **Influence fields:** use soft radial or multi-point surface gradients around important centres.
4. **Route-first representation:** for systems that were network-like rather than territorially uniform, emphasise cities and routes instead of filled land.

Never imply that a broad glow equals precise sovereign control.

## 7. Event density rules

- Maximum visible unselected event markers at once: 18
- Maximum simultaneous labelled cities: 8
- Maximum visible route particle systems: 12
- Hide or cluster less relevant content based on camera distance and selected mode
- Guided mode may override these limits for authored scenes

## 8. Content copy limits

- Event summary: 35 words maximum
- Event significance: 70 words maximum
- Entity summary: 60 words maximum
- Chapter narration: 90 words maximum
- Route summary: 45 words maximum

## 9. Responsible data rule

The application must not fabricate precision. Whenever data is broad or interpretive, use the provided accuracy label.

## 10. Seed content

A curated starter dataset is provided at:

`data/atlas_seed.json`

Claude may improve wording, validation, and structure, but should preserve the intended global balance and historical framing.
