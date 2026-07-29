# ATLAS OF TIME — Implementation Sequence

Claude should build the entire project in one continuous workflow, but internally follow this order.

## Stage 1 — Foundation

- initialise Vite React TypeScript project
- configure linting, formatting, tests, and Playwright
- create design tokens and global CSS
- create typed data loaders and validation
- establish Zustand state slices

## Stage 2 — Core 3D object

- render Earth
- add atmosphere
- add lighting and subtle background
- add orbit controls
- add land outlines
- verify performance before adding historical layers

## Stage 3 — Timeline instrument

- build timeline ring geometry and DOM interaction layer
- implement continuous time state
- add inertia, damping, anchors, keyboard, and wheel support
- build date formatter
- connect timeline to globe visual state

## Stage 4 — Historical layers

- city system
- event marker system
- territory/influence overlays
- route system
- mode filtering
- contextual selection

## Stage 5 — Cinematic camera and panels

- camera director
- event fly-to behaviour
- right-side context panel
- onboarding
- help/about

## Stage 6 — Guided journey

- chapter state machine
- narration display
- camera beats
- controlled layer emphasis
- pause, skip, replay, exit
- final modern-world composition

## Stage 7 — Then vs Now

- location selection
- A/B time controls
- clipping plane or shader split
- compare labels
- responsive mobile behaviour

## Stage 8 — Polish

- sound design or graceful silent mode
- hover and focus interactions
- reduced-motion mode
- adaptive visual quality
- loading sequence
- empty/error states

## Stage 9 — Verification

- run lint
- run typecheck
- run unit/component tests
- run production build
- run Playwright
- inspect desktop and mobile screenshots
- fix visual and interaction defects
- update README with exact run and deploy commands

## Build discipline

Do not stop after producing a prototype. Continue until the application satisfies the acceptance checklist.

Do not replace required functionality with static mockups.

Do not use placeholder text such as lorem ipsum.

Do not create fifty disconnected pages. The experience should remain focused on one evolving globe.
