# Implementation Plan: F/A-18 Radar Operator Simulator (Study-Level Intercept Trainer)

**Branch**: `001-fa18-radar-sim` | **Date**: 2026-06-28 | **Spec**: [spec.md](./spec.md)  
**Input**: Feature specification from `specs/001-fa18-radar-sim/spec.md`

## Summary

Build a browser-based, study-level F/A-18 **air-to-air radar operator** trainer. The player operates a faithful radar attack display — search and track modes, accurate symbology, antenna/scan controls — to build and identify an air picture, run beyond-visual-range (BVR) intercepts within rules of engagement, support shots to impact, and earn a scored debrief across selectable scenarios.

**Technical approach**: A framework-free **TypeScript** simulation core (deterministic, fixed-timestep: kinematics, radar scan + detection, track files, weapon-employment zones, engagement assessment, scoring) decoupled from an **HTML5 Canvas 2D** renderer and a keyboard/mouse input layer. Bundled with **Vite**, unit-tested with **Vitest**, shipped as a **static site** with `localStorage` persistence. No backend, accounts, or network play. Because hostiles can shoot back, the player also reacts to radar-warning (RWR) cues and defends (notch/drag) to survive; runs support pause and time-acceleration, and a short guided introduction onboards new users.

## Technical Context

**Language/Version**: TypeScript 5.x (strict mode), compiled to ES2022  
**Primary Dependencies**: HTML5 Canvas 2D API (rendering); Vite (dev server + bundler). No UI/runtime framework (the "vanilla TS + Canvas" approach).  
**Storage**: Browser `localStorage` for scores/progress/settings; scenarios are bundled declarative data (JSON authored, validated against a schema).  
**Testing**: Vitest for unit tests of the simulation core (DOM-free, fast, deterministic). Optional Playwright UI smoke deferred (out of scope for v1).  
**Target Platform**: Modern desktop browsers (Chromium, Firefox, WebKit); static hosting (any file server / GitHub Pages).  
**Project Type**: Single-project web frontend (static single-page app), no server tier.  
**Performance Goals**: 60 fps rendering; deterministic simulation at a fixed 60 Hz tick; input-to-feedback latency < 50 ms; smooth operation on a typical modern laptop (SC-006).  
**Constraints**: Fully client-side and offline-capable after first load; the simulation core (`src/sim/`) MUST have **zero DOM dependencies** so it runs and tests under Node; deterministic given the same inputs (seeded RNG).  
**Scale/Scope**: One player-controlled ownship versus scripted/AI contacts; up to ~32 simultaneous contacts per scenario; the 4 prioritized user stories from the spec; a small launch set of scenarios (≈4–6).

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

The project constitution (`.specify/memory/constitution.md`) is currently the **unratified template** with placeholder principles, so it defines no enforceable, project-specific gates. Default engineering principles are applied instead:

| Principle | Assessment | Status |
|-----------|------------|--------|
| Simplicity / YAGNI | Single static project; no backend, database, or UI framework. | PASS |
| Testability | Simulation core is pure and deterministic (seeded RNG, fixed timestep), DOM-free → fast unit tests. | PASS |
| Separation of concerns | Hard boundary: `sim` (logic) ↔ `render` (Canvas) ↔ `input` (devices) ↔ `ui` (menus). Renderer reads an immutable view-model; never mutates sim state. | PASS |
| Observability/Debuggability | Deterministic replay from a seed + recorded command stream; on-screen debug overlay. | PASS |

**Result**: No violations; Complexity Tracking left empty. *Recommendation: run `/speckit.constitution` to ratify real principles before scaling the codebase.*

## Project Structure

### Documentation (this feature)

```text
specs/001-fa18-radar-sim/
├── plan.md              # This file (/speckit.plan output)
├── research.md          # Phase 0 output
├── data-model.md        # Phase 1 output
├── quickstart.md        # Phase 1 output
├── contracts/           # Phase 1 output
│   ├── scenario.schema.json   # Authoring contract for scenario data files
│   └── sim-core-api.md        # Public interface of the simulation core
├── checklists/
│   └── requirements.md  # Spec quality checklist (from /speckit.specify)
└── tasks.md             # Phase 2 output (/speckit.tasks — NOT created here)
```

### Source Code (repository root)

```text
index.html                   # Canvas host + entry script
vite.config.ts               # Build/dev config (static output)
tsconfig.json                # TS strict config
package.json                 # Scripts: dev / build / preview / test

src/
├── main.ts                  # Bootstrap: canvas, loop, state machine wiring
├── app/
│   ├── loop.ts              # Fixed-timestep loop; pause + time-acceleration (ticks/sec)
│   └── state.ts             # App state machine: MENU → BRIEF → RUN → DEBRIEF
├── sim/                     # PURE simulation core — NO DOM imports
│   ├── world.ts             # World state + step(dt, commands) → events
│   ├── types.ts             # sim-core public types: Command / SimEvent / ViewModel
│   ├── rng.ts               # seeded deterministic PRNG (pure; built from seed in createWorld)
│   ├── units.ts             # nm / ft / kn / deg helpers, conversions
│   ├── math.ts              # vectors, bearing/range/closure/aspect geometry
│   ├── aircraft.ts          # truth-state contacts: kinematics, allegiance, type
│   ├── behaviors.ts         # scripted AI routes / reactions (crank, defend)
│   ├── radar/
│   │   ├── radar.ts         # radar mode state machine + commands
│   │   ├── modes.ts         # RWS / TWS / STT / ACM definitions
│   │   ├── scan.ts          # scan-volume geometry + frame-time model
│   │   ├── detection.ts     # gating + simplified detection probability
│   │   ├── tracks.ts        # track files: init, update, coast, drop, gimbal
│   │   └── acm.ts           # ACM close-range auto-acquisition (boresight/vert/wide)
│   ├── weapons/
│   │   ├── weapon.ts        # weapon definitions (active / semi-active / IR)
│   │   ├── wez.ts           # weapon-employment zone (Rmax / Rne / Rmin)
│   │   └── engagement.ts    # launch, time-of-flight, support, assessment
│   ├── threats.ts           # hostile weapon employment + RWR threat warnings
│   ├── identification.ts    # multi-source ID: IFF / off-board (AWACS) / behavior
│   ├── scoring.ts           # objective evaluation + score breakdown
│   └── scenario.ts          # scenario schema types + loader/validator/runner
├── scenarios/               # Declarative scenario data (*.json) + index (incl. guided tutorial)
├── render/                  # Canvas 2D rendering — reads sim view-model only
│   ├── ddi.ts               # display frame: range rings, scan lines, labels
│   ├── scope.ts             # radar attack format: contacts/tracks placement
│   ├── symbology.ts         # search bricks, track symbols, cursor, TD box, cues
│   ├── rwr.ts               # radar-warning threat ring + incoming-missile cues
│   ├── legend.ts            # always-available controls/symbology legend overlay
│   └── theme.ts             # phosphor palette, fonts, line weights
├── input/
│   ├── controls.ts          # device events → sim/app commands
│   └── bindings.ts          # keybinding + mouse mapping (TDC slew, designate)
├── ui/                      # DOM overlays (outside the scope canvas)
│   ├── menu.ts              # scenario select
│   ├── brief.ts             # pre-mission brief
│   ├── debrief.ts           # post-mission score breakdown
│   └── tutorial.ts          # guided intro step prompts (onboarding)
├── audio/                   # Optional sound cues (behind a setting)
│   └── cues.ts              # radar tones, RWR launch warble
└── persistence/
    └── storage.ts           # localStorage scores/progress/settings (versioned)

tests/
└── unit/                    # Vitest: math, scan/detection, tracks, acm, wez,
                             # engagement, threats/defense, identification, scoring
```

**Structure Decision**: Single static web project. The decisive boundary is `src/sim/` (pure, deterministic, DOM-free, the bulk of the "study-level" fidelity and the primary unit-test target) versus `src/render/`, `src/input/`, and `src/ui/` (browser-facing). The renderer consumes an immutable view-model produced by the sim each tick and never mutates simulation state, which keeps the radar logic testable in isolation and the rendering swappable.

## Complexity Tracking

> No constitution violations to justify. Section intentionally empty.
