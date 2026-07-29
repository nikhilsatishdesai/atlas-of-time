# ATLAS OF TIME — Technical Architecture

## 1. Recommended stack

- Vite
- React
- TypeScript
- Three.js
- `@react-three/fiber`
- `@react-three/drei`
- Zustand
- Framer Motion for DOM UI
- `topojson-client`
- `world-atlas`
- Vitest
- React Testing Library
- Playwright
- ESLint
- Prettier

Use npm unless the environment is already configured for another package manager.

## 2. Why Vite instead of a large framework

Atlas of Time is a single immersive client-side experience. Vite keeps the project fast, simple, and deployable without unnecessary server architecture.

## 3. Top-level architecture

```text
App
├── ExperienceShell
│   ├── GlobeCanvas
│   │   ├── Earth
│   │   ├── Atmosphere
│   │   ├── LandOutlines
│   │   ├── TerritoryLayer
│   │   ├── CityLayer
│   │   ├── EventLayer
│   │   ├── RouteLayer
│   │   ├── TemporalSplitPlane
│   │   └── CameraDirector
│   ├── TimelineRing
│   ├── ModeSelector
│   ├── DateReadout
│   ├── ContextPanel
│   ├── GuidedJourneyControls
│   ├── Onboarding
│   ├── AudioControls
│   └── AboutPanel
└── State + data selectors
```

## 4. State architecture

Use Zustand slices:

- timeline state
- selection state
- globe/camera state
- mode state
- guided journey state
- settings state
- audio state

Do not put every frame update into React state. Use refs and Three.js frame loops for high-frequency animation.

## 5. Globe rendering strategy

### Earth

- sphere geometry with moderate segments
- dark procedural or texture-based material
- subtle roughness and normal detail
- atmosphere shell using Fresnel shader

### Land outlines

Convert world-atlas TopoJSON to GeoJSON at runtime or build time. Project line coordinates onto the sphere with a slight radius offset.

### Historical overlays

- Prefer instancing and shared materials.
- Precompute region geometries where possible.
- Crossfade between snapshots rather than remeshing every frame.
- Use soft opacity and depth controls to avoid z-fighting.

### Cities and events

- Use instanced meshes or point sprites.
- Keep labels in DOM overlays or Drei Html only for selected/high-priority items.

### Routes

- Use Catmull-Rom or great-circle curves.
- Animate a limited number of particles along each curve.
- Suspend low-priority animations when off-camera.

## 6. Timeline system

The timeline maps pointer movement to a continuous year value.

Recommended state:

```ts
interface TimelineState {
  currentYear: number;
  targetYear: number;
  velocity: number;
  isDragging: boolean;
  selectedAnchorYear?: number;
}
```

Use damped interpolation between `currentYear` and `targetYear`.

Use non-linear mapping so modern centuries receive more physical timeline space than ancient millennia.

Example conceptual weighting:

- 3200 BCE–500 BCE: 25%
- 500 BCE–1000 CE: 25%
- 1000–1750: 20%
- 1750–1914: 12%
- 1914–1991: 10%
- 1991–2026: 8%

## 7. Camera director

Create a central camera service with:

- flyToLocation
- orbitTo
- setDistance
- runBeatSequence
- cancelSequence
- returnToUserControl

Camera animations must be interruptible.

## 8. Guided mode

Guided mode is a deterministic state machine:

```text
idle
→ intro
→ chapter transition
→ camera beat
→ narration reveal
→ event focus
→ chapter outro
→ next chapter
→ final view
→ complete
```

The user can pause, skip, replay, or exit.

## 9. Then vs Now implementation

Use one of these approaches:

### Preferred

Render the historical layers twice with clipping planes. One render group uses time A; the other uses time B.

### Fallback

Use a shader-based wipe across the globe surface while keeping event, city, and route layers in separate clipped groups.

## 10. Performance targets

- Aim for smooth interaction on a normal modern laptop.
- Clamp device pixel ratio to a sensible range.
- Use adaptive quality for particles and atmosphere.
- Avoid loading large uncompressed textures.
- Lazy-load audio.
- Suspend animations when the document is hidden.
- Use instancing for repeated markers.
- Use memoised data selectors.
- Avoid dozens of Drei Html elements.

## 11. Quality levels

Provide automatic quality tiers:

- High
- Balanced
- Reduced

Reduced should lower:

- particle count
- route density
- atmosphere samples
- shadow quality
- anti-aliasing cost

## 12. Accessibility

- keyboard navigation for timeline and controls
- visible focus states
- screen-reader summaries for selected events
- high contrast text
- reduced motion mode
- mute control
- no essential information encoded only by colour

## 13. Error handling

- Show a graceful fallback if WebGL is unavailable.
- Validate seed data at startup.
- Ignore malformed content entries without crashing the scene.
- Catch texture/audio loading failures.

## 14. Testing

### Unit tests

- date formatting
- timeline mapping
- event filtering by year
- mode filtering
- data validation
- guided chapter ordering

### Component tests

- onboarding
- mode selector
- context panel
- guided controls
- reduced motion behaviour

### E2E tests

- load experience
- scrub timeline
- select event
- change mode
- launch and exit guided journey
- activate compare mode
- keyboard controls

## 15. Deployment

The final build must be deployable as static assets to Vercel, Netlify, or GitHub Pages.
