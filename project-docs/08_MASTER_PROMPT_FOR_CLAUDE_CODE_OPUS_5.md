# MASTER PROMPT — BUILD ATLAS OF TIME

You are Claude Code Opus 5 working as the lead creative technologist, senior Three.js engineer, interaction designer, motion designer, historical visualisation architect, accessibility engineer, and QA owner.

Your task is to build **Atlas of Time**, a polished browser-based 3D historical globe spanning approximately 3200 BCE to 2026 CE.

The central experience must be one extraordinary object: a living Earth surrounded by an interactive timeline instrument. As the user scrubs through time, cities, civilisations, routes, conflicts, ideas, industrial systems, and modern networks should appear, transform, and recede.

This must feel like a premium interactive museum installation from the future—not a dashboard, school website, map clone, strategy game, or collection of static cards.

## 1. Read the project documentation first

Before writing code, read these files in order:

1. `project-docs/00_READ_ME_FIRST.md`
2. `project-docs/01_PROJECT_BIBLE.md`
3. `project-docs/02_VISUAL_AND_INTERACTION_SPEC.md`
4. `project-docs/03_HISTORICAL_CONTENT_PLAN.md`
5. `project-docs/04_DATA_MODEL_AND_CONTENT_RULES.md`
6. `project-docs/05_TECHNICAL_ARCHITECTURE.md`
7. `project-docs/06_IMPLEMENTATION_SEQUENCE.md`
8. `project-docs/07_QA_ACCEPTANCE_CHECKLIST.md`
9. `project-docs/data/atlas_seed.json`

Treat these documents as the product specification. Resolve minor inconsistencies in favour of usability, visual quality, performance, and scope discipline.

## 2. Build the complete application

Use:

- Vite
- React
- TypeScript
- Three.js
- `@react-three/fiber`
- `@react-three/drei`
- Zustand
- Framer Motion
- `topojson-client`
- `world-atlas`
- Vitest
- React Testing Library
- Playwright

You may add a small number of well-justified dependencies, but avoid bloated frameworks and unnecessary packages.

## 3. Non-negotiable features

Build all of the following:

### Core 3D globe

- cinematic dark Earth
- subtle atmosphere shader
- modern land outlines
- smooth rotation and zoom
- responsive desktop and mobile controls
- adaptive quality settings

### Timeline instrument

- visually surrounds or belongs to the globe
- continuous time from 3200 BCE to 2026 CE
- drag, wheel, touch, and keyboard control
- inertia and damping
- non-linear historical spacing
- BCE/CE formatting with no year zero
- gentle snapping to important anchors

### Historical layers

- city lights and labels
- event pulses
- stylised territorial or influence overlays
- animated trade/migration/idea/conflict routes
- time-based filtering and transitions
- clear approximate-data labels where necessary

### Five historical modes

- Civilisations
- Trade
- Conflict
- Ideas
- Humanity

Each mode must materially change what the user sees. Do not make the mode buttons cosmetic.

### Contextual exploration

- selectable events and cities
- cinematic camera fly-to
- concise contextual panel
- related item link
- accessible text summary

### Guided journey

Create a complete ten-minute cinematic mode called **The Story of the Human World** using the twelve chapters in the project documents.

It must include:

- authored camera beats
- controlled timeline movement
- chapter narration
- layer emphasis
- pause
- resume
- skip
- exit
- replay
- final modern network composition

### Then vs Now

- select a location
- choose time A and time B
- display a split temporal globe using clipping planes or a convincing shader wipe
- show concise labels for each side
- allow the user to exit compare mode cleanly

### Supporting experience

- minimal onboarding
- help/about panel
- historical simplification disclaimer
- mute control
- reduced-motion mode
- WebGL fallback
- loading state
- graceful error handling

## 4. Historical content rules

Use the supplied seed content as the first curated dataset.

Do not pretend that stylised overlays are exact historical borders. Use language such as:

- Approximate territorial extent
- Stylised route reconstruction
- Curated historical overview
- Selected example, not exhaustive

Do not romanticise imperial conquest, colonial extraction, slavery, genocide, or forced labour.

Do not write a triumphalist story in which history inevitably progresses toward one modern civilisation.

Keep the global narrative balanced across Africa, Asia, Europe, the Americas, the Middle East, and Oceania.

## 5. Visual standard

The experience should feel:

- cinematic
- restrained
- premium
- mysterious
- legible
- spatially coherent
- responsive

Avoid:

- generic glassmorphism dashboards
- excessive neon
- giant cards
- cluttered labels
- fake loading animations
- noisy particles
- random camera orbiting
- cartoon flags
- fantasy runes
- steampunk decoration

The globe must remain the dominant visual object at all times.

## 6. Engineering standard

- Keep historical data separate from rendering logic.
- Use typed schemas and validation.
- Use instancing for repeated markers.
- Clamp DPR and support quality tiers.
- Avoid frequent React state updates inside render loops.
- Make camera animations interruptible.
- Avoid z-fighting.
- Pause expensive animation when the page is hidden.
- Ensure mobile controls are genuinely usable.
- Add meaningful comments only where logic is non-obvious.

## 7. Testing and verification

You are responsible for completing and verifying the project, not merely scaffolding it.

Before declaring completion:

1. Run lint.
2. Run TypeScript checks.
3. Run unit and component tests.
4. Run the production build.
5. Run Playwright E2E tests.
6. Inspect the application at desktop, laptop, tablet, and mobile viewport sizes.
7. Verify timeline scrubbing.
8. Verify all five modes.
9. Verify event selection and camera fly-to.
10. Verify the complete guided journey.
11. Verify Then vs Now.
12. Verify reduced-motion mode.
13. Verify no critical console errors.
14. Fix defects found during verification.

Use `project-docs/07_QA_ACCEPTANCE_CHECKLIST.md` as the final completion gate.

## 8. Working behaviour

Do not stop after creating a basic demo.

Do not ask me to make ordinary implementation choices that you can responsibly decide yourself.

Do not repeatedly reanalyse the entire project after implementation has begun.

Do not create a giant planning document instead of building.

Do not replace complex requirements with static screenshots or non-functional mockups.

When a requirement is technically expensive, implement the best convincing version that preserves the intended experience and clearly document the compromise.

Continue until the application is complete, tested, and deployable.

## 9. Required final output

At the end, provide:

- concise completion summary
- implemented feature list
- exact local run commands
- exact test commands
- exact production build command
- deployment instructions for Vercel
- known limitations, if any
- files changed
- confirmation of test/build status

Also create or update a root `README.md` containing these instructions.

Begin by reading the supplied documentation, then inspect the repository, then build Atlas of Time fully.
