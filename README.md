# Atlas of Time

**Five thousand years. One living world.**

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2Fnikhilsatishdesai%2Fatlas-of-time)

A cinematic, browser-based 3D historical globe spanning 3400 BCE to 2026 CE. One
Earth suspended in a dark void, wrapped in a chronological instrument. Scrub the
ring and the world changes: cities kindle and fade, empires bloom and recede,
trade networks thicken, ideas travel outward from where they began, industrial
light spreads across the night side, and orbital traces close over the planet.

Built with Vite, React, TypeScript, Three.js, React Three Fiber, Zustand and
Framer Motion. No backend, no external asset hosts — the whole experience ships
as static files.

---

## Quick start

```bash
npm install
```

```bash
npm run dev
```

Then open http://127.0.0.1:5173.

`npm install` is required before the first run: the country topology is copied
out of `node_modules/world-atlas` by `scripts/prepare-data.mjs`, which `predev`
and `prebuild` run automatically.

---

## Commands

| Command | What it does |
| --- | --- |
| `npm run dev` | Dev server with HMR on port 5173 |
| `npm run build` | Type-check, then produce the production bundle in `dist/` |
| `npm run preview` | Serve the built bundle on port 4173 |
| `npm run lint` | ESLint across `src`, `e2e` and `scripts` |
| `npm run typecheck` | `tsc --noEmit` over the whole project |
| `npm test` | Vitest unit and component suite |
| `npm run test:watch` | Vitest in watch mode |
| `npm run test:e2e` | Playwright end-to-end suite (desktop + mobile projects) |
| `npm run test:e2e:install` | Download the Chromium build Playwright needs |
| `npm run verify` | `lint` → `build` → `test` in one pass |
| `npm run format` | Prettier over sources |
| `npm run prepare:data` | Re-copy the seed and country topology |

### Production build

```bash
npm run build
```

Output lands in `dist/` as static files. `npm run preview` serves exactly that
bundle if you want to check it before shipping.

### End-to-end tests

```bash
npm run test:e2e:install && npm run test:e2e
```

Playwright builds and previews the app itself, then runs the suite at 1440×900
and on an emulated Pixel 7. It launches Chromium with SwiftShader so WebGL works
on machines without a GPU.

---

## Deploying

The build is a static bundle — any static host will do.

### Vercel

**From the dashboard (recommended).** Go to [vercel.com/new](https://vercel.com/new),
import `nikhilsatishdesai/atlas-of-time`, and press Deploy. Vercel reads
`vercel.json`, detects Vite, and every later push to `main` redeploys
automatically. No environment variables are required.

**From the CLI.**

```bash
npx vercel login && npx vercel --prod
```

Either way the settings are:

- Framework preset: **Vite**
- Build command: `npm run build`
- Output directory: `dist`
- Install command: `npm install`

`npm run build` runs `prepare:data` first, which copies the country topology out
of `node_modules/world-atlas` into `public/data`. That directory is generated
rather than committed, so a clean checkout builds correctly on any host.

### Netlify

Build command `npm run build`, publish directory `dist`.

### GitHub Pages

Pages serves from a sub-path, so tell Vite about it at build time:

```bash
VITE_BASE=/your-repo-name/ npm run build
```

Publish the resulting `dist/` directory.

---

## What is in the experience

### The globe

- Custom-shaded dark Earth: land/ocean from an equirectangular mask, large-scale
  relief, fine grain, a narrow warm terminator, an ocean glint, and a night side
  whose city glow grows with the industrial era.
- Fresnel atmosphere shell lit on the sunward limb.
- Coastlines projected as great-circle-densified line segments. Modern political
  borders fade in only after ~1850, because they would be an anachronism over
  most of the timeline.
- Orbit, zoom and pinch with damping; zoom limits scale with the viewport so the
  globe can never clip or escape its frame.
- A slow arrival drift that stops the moment you touch anything.

### The timeline instrument

- A 216° engraved dial around the globe on desktop; a shallow curved scrubber at
  the foot of the screen on narrow viewports.
- Continuous time from 3400 BCE to 2026 CE with non-linear spacing — the last
  three centuries get far more travel than the Bronze Age.
- Drag (arc or handle), wheel, touch, and full keyboard control
  (`←`/`→`, `Page Up`/`Page Down`, `Home`/`End`, `Shift` for fine steps).
- Inertia with exponential damping, and a gentle snap onto 32 historical anchors
  when movement slows.
- Era bands, density-graded ticks, a live date readout, and an anchor label that
  names the moment you have landed on.
- The dial recedes when the camera dives in close, so it never cuts across the
  planet.

### Five lenses

Each one materially changes the composition, not just a highlight colour:

| Lens | What comes forward |
| --- | --- |
| **Civilisations** | Territorial and influence overlays at full strength |
| **Trade** | Commercial and maritime networks with flowing particles |
| **Conflict** | Expanding pressure waves, front lines, fracture markers |
| **Ideas** | Geodesic diffusion fronts for beliefs, printing, science, rights |
| **Humanity** | City light, migration routes, urban growth, connectivity |

### Historical layers

- ~100 cities as instanced light points, sized by authored importance and era
  growth, with collision-avoided labels capped at eight.
- 52 events as instanced markers with five distinct authored visual cues
  (pulse, wave, route, glow, fracture) so category never rests on colour alone.
- 25 formations painted as translucent territory: modern-country masks that
  crossfade between authored snapshots, or soft influence fields where a country
  mask would badly overstate the reach.
- 22 routes as camera-facing ribbons with flow gradients and particle streams.
- 16 idea diffusions as expanding geodesic fronts.
- Orbital traces from 1957 onward.

### Contextual exploration

Select an event, city, formation or network from the globe or from the list on
the left. The camera flies along a curved path to the location and a panel opens
with the date, region, a short summary, a "Why it matters" paragraph, a linked
related item, and an accuracy label. The same text is announced to screen
readers.

### The Story of the Human World

A ten-minute guided journey through the twelve authored chapters, with camera
beats, controlled timeline movement, per-chapter lens changes, narration, and a
final networked-planet composition. Pause, resume, skip forward and back, exit
at any time, or replay from the end. The camera is always interruptible — any
input hands control straight back.

### Then vs Now

Pick a place, open compare, and a luminous seam cuts the globe. Each hemisphere
renders the full historical stack at its own date: territory, city light, routes,
events and labels. Drag the ring to move whichever handle you are editing, or
type dates directly.

### Supporting experience

Three-instruction onboarding, help and about panels with the simplification
disclaimer, procedural sound (off by default), reduced-motion mode, three quality
tiers, a loading veil, a WebGL fallback that presents the same history as
readable text, and graceful handling of malformed content.

---

## Accessibility

- The timeline is a real `role="slider"` with `aria-valuetext` reading the
  formatted year; every control has an accessible name and a visible focus ring.
- The **In view** list is a full keyboard and screen-reader path to selection —
  picking a glowing dot on a rotating sphere is not something every user can do.
  It stays available on mobile as a horizontal strip.
- Selections are announced through a polite live region.
- `prefers-reduced-motion` is honoured on load and if it changes: camera flights
  shorten, timeline inertia is dropped, route particles are disabled and panel
  transitions collapse. It can also be toggled by hand.
- Event category is carried by marker shape as well as colour; formations carry
  named labels in the list.
- Audio is muted by default with an always-visible control.

---

## Historical responsibility

This is a curated visual interpretation, not a scholarly atlas, and it says so
in the About panel and on every interpretive layer.

- Territory is drawn from modern country outlines or soft influence fields and
  labelled **Approximate territorial extent** or **Approximate area of
  influence**. Several formations shown never had a continuous frontier at all.
- Routes are single strands standing in for shifting bundles of paths, ports and
  intermediaries: **Stylised route reconstruction**.
- Conquest, enslavement, forced labour and genocide are named as such. The
  Atlantic system is drawn as a system; abolition is rooted in the Haitian
  Revolution rather than in European philanthropy; indentured labour and the
  partition of Africa are present alongside industrial growth.
- Every inhabited continent is represented in the events, cities, routes and
  diffusions — including Austronesian voyaging, the Bantu migrations, the Inca
  road system, Great Zimbabwe, Cahokia and Vijayanagara.
- Nothing in the framing implies a single inevitable road to the present. The
  journey closes on the line the brief asks for: *the world did not arrive here
  by one road.*

---

## Project layout

```
src/
  data/          seed JSON, curated extension, validation, lookup maps
  types/         historical content types
  state/         Zustand store
  systems/
    time/        continuous clock, non-linear mapping, year formatting
    geo/         sphere maths, topology loading
    territory/   equirectangular painters for overlays and the land mask
    globe/       shader chunks, framing, lighting, quality tiers, label bus
    camera/      interruptible camera director
    guided/      guided journey plan and state machine
    audio/       procedural WebAudio engine
  components/
    globe/       Earth, outlines, territory, fields, routes, markers, rig
    ui/          dial, panels, lens selector, overlays
e2e/             Playwright specs
scripts/         data preparation, screenshot harness
```

Content lives entirely in `src/data`. Adding or revising an event, city, route,
formation or diffusion needs no change to any rendering code.

---

## Notable implementation choices

**Territory is painted, not triangulated.** Overlays are drawn into an
equirectangular canvas and sampled by the globe shaders. That removes z-fighting
between overlapping empires entirely, makes crossfades and growth trivial, and
keeps any number of shapes on one texture. Edges are found from the local alpha
gradient in the shader, so every formation gets a contour without extra geometry.

**Diffusion and conflict use geodesic fields.** Fronts are computed as
`acos(dot(normal, origin))` on a shell, so they stay circular on the sphere at
any size — something sprites and polygons cannot manage near the poles or across
the antimeridian.

**The timeline lives outside React.** The continuous year is a module singleton
integrated in one rAF loop; 3D layers read it directly in their frame callbacks
and DOM components subscribe at a rate suited to what they display. Nothing
re-renders the tree per frame.

**Compare uses a world-space half-space test in every material.** This is the
same per-fragment plane discard three.js performs for `material.clippingPlanes`,
but keeping the plane in world space lets the camera re-derive it each frame so
the seam always reads as a vertical incision on screen, and it works identically
for the CPU-billboarded markers.

**The lighting is deliberately not astronomical.** The key light is anchored to
the camera at a fixed offset. A physically correct terminator regularly leaves
whichever region you are reading about in complete darkness; this keeps a night
crescent — and therefore the city-light story — permanently visible without ever
hiding the subject.

---

## Known limitations

- **Territory is approximate by construction.** Modern-country masks are a coarse
  stand-in for historical extents; they overstate control over deserts, steppe
  and interiors. Where the distortion would be severe — Nile-valley Egypt,
  Mesopotamia, the Indus, the Atlantic system — influence fields are used
  instead. Modern Russia is deliberately left unfilled in the Mongol masks
  because Golden Horde authority covered its western steppe, not Siberia.
- **Timeline start.** The brief says "approximately 3200 BCE"; the earliest
  authored event is 3400 BCE, so the instrument starts there in order to make
  every piece of content reachable.
- **Content density varies.** The dataset is curated, not encyclopaedic. Some
  stretches — notably 100 BCE to 200 CE — genuinely have few authored events, so
  the list leans on formations and networks there.
- **Compare renders the stack twice.** On the Reduced quality tier this is the
  most expensive thing the app does.
- **No offline history reconstruction.** Then vs Now compares city light,
  territory, routes and events, not reconstructed streetscapes.
- **Audio is synthesised.** There is no recorded score; the drone, scrub ticks
  and chapter accents are generated at runtime.

---

## Status

| Check | Result |
| --- | --- |
| `npm run lint` | 0 errors, 0 warnings |
| `npm run typecheck` | clean |
| `npm test` | 94 passed (9 files) |
| `npm run build` | succeeds |
| `npm run test:e2e` | 29 passed, 3 skipped (mobile-only specs under the desktop project) |

Verified by inspection at 1440×900, 1366×768, 834×1112 and 390×844.
