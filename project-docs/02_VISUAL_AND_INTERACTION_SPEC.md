# ATLAS OF TIME — Visual and Interaction Specification

## 1. Art direction

The visual language is **future museum + celestial instrument + editorial historical atlas**.

The globe should feel like a rare scientific artefact displayed in a dark observatory.

### Avoid

- neon cyberpunk overload
- fantasy runes
- steampunk gears
- generic blue hologram UI
- cartoon flags
- oversized glassmorphism cards
- dense dashboard layouts
- noisy starfields
- constant camera motion

## 2. Colour system

### Environment

- Void black: `#05070A`
- Deep blue-black: `#08111C`
- Panel graphite: `#111820`
- Fine divider: `rgba(255,255,255,0.10)`

### Earth

- Ocean dark: `#071722`
- Land neutral: `#1B2A2C`
- Night-side city light: warm ivory
- Atmosphere: desaturated cyan-white

### Historical accents

Use restrained, period-sensitive palettes rather than one colour per country.

- Early river civilisations: clay, ochre, lapis
- Classical Mediterranean: muted crimson, bronze, marble
- South Asian formations: saffron, sandstone, indigo
- East Asian formations: jade, lacquer red, parchment gold
- Islamic networks: turquoise, brass, deep teal
- Steppe systems: pale gold, white, weathered leather
- Early modern oceanic empires: desaturated royal colours
- Industrial era: steel, coal, amber electricity
- Modern era: cool white, signal red, data cyan

## 3. Primary layout

### Desktop

- Globe occupies roughly 58–65% of viewport width.
- Timeline ring encircles or partially encircles the globe.
- Minimal top-left identity block.
- Right-side contextual panel appears only after selection.
- Bottom edge contains a compact mode selector and current date.
- Guided journey control remains visible but unobtrusive.

### Mobile

- Globe fills upper 60%.
- Timeline becomes a horizontal curved scrubber.
- Info panel becomes a bottom sheet.
- Modes become a five-item scrollable pill row.
- Preserve pinch zoom and one-finger rotation.

## 4. Globe design

### Geometry

- High-quality sphere with controlled polygon density.
- Slight topographic normal detail, but not photoreal terrain.
- Atmosphere shell with subtle Fresnel effect.
- Night/day lighting should be artistic rather than astronomically simulated.

### Surface

Base Earth should be intentionally subdued so historical overlays remain legible.

### Land boundaries

Use world-atlas/TopoJSON or equivalent for modern land outlines. Historical overlays may use stylised country-group masks, influence polygons, arcs, and region glows.

## 5. Timeline ring

The ring is a physical-looking temporal instrument surrounding the globe.

### Required behaviours

- drag clockwise or anticlockwise to move through time
- inertial movement with damping
- keyboard arrow support
- scroll-wheel support when pointer is over the ring
- snap gently to important historical anchors when moving slowly
- continuous date readout
- century and era markers that change density based on zoomed timeline scale

### Date formatting

- `3200 BCE`
- `500 BCE`
- `117 CE`
- `1453`
- `1945`
- `2026`

Do not display year zero.

## 6. Camera behaviour

### Free exploration

- smooth orbit control
- restrained zoom limits
- no accidental globe clipping
- damping enabled
- camera returns gently from extreme angles

### Event selection

- camera flies along a curved path
- target location rotates into view
- zoom stops at a comfortable global/regional distance
- selected marker expands once, then settles

### Guided mode

Use authored camera beats rather than random orbiting.

## 7. Historical visual grammar

### Cities

- small light points
- size based on authored importance, not exact population
- appear with a short bloom, then stabilise
- labels only for selected or chapter-relevant cities

### Civilisations and empires

- translucent surface overlays
- soft edge glow
- subtle animated contour or grain
- crossfade and growth between snapshots
- never cover the globe with fully opaque colour

### Trade routes

- elegant curved arcs or surface-hugging paths
- particles move slowly and directionally
- route intensity varies by selected period
- no excessive “airline map” clutter

### Conflict

- brief pressure wave, fracture line, or directional pulse
- avoid explosions and game effects
- use red sparingly

### Ideas and technologies

- diffuse particle fronts or expanding network constellations
- visually distinct from military expansion

### Industrialisation

- growing amber-white urban light
- selected smoke or rail-line motifs, kept subtle

### Modern connectivity

- shipping, aviation, fibre, and orbital paths appear in layers
- density should feel impressive but remain readable

## 8. Context panel

The panel should contain:

- title
- date or range
- location/region
- 2-sentence summary
- “Why it matters” paragraph
- one related event or route
- a small accuracy label where appropriate

The panel must not exceed roughly 180–220 words for any single event.

## 9. Then vs Now mode

### Interaction

1. User selects a location.
2. User activates Compare.
3. Two dates are selected using A/B handles.
4. A vertical temporal plane passes through the globe.
5. One side shows time A and the other shows time B.

### Visual approach

Do not reconstruct full historical cities. Compare using:

- city light density
- labels
- nearby territorial overlay
- route density
- selected event markers
- short contextual captions

This keeps the feature visually striking and technically feasible.

## 10. Sound design

Sound is optional but recommended.

- low atmospheric drone
- subtle granular ticks while scrubbing time
- restrained tonal accents at chapter transitions
- faint route movement texture
- no bombastic trailer music
- mute control always visible

## 11. Onboarding

Maximum three instructions:

1. Drag the globe to explore.
2. Drag the ring to move through time.
3. Select a pulse to understand what changed.

Onboarding should disappear after interaction and remain accessible from Help.

## 12. Motion safety

- honour `prefers-reduced-motion`
- provide reduced camera movement
- disable high-density particle motion in reduced mode
- avoid rapid flashes
