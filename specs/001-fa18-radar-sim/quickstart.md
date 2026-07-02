# Quickstart: F/A-18 Radar Operator Simulator

**Feature**: `001-fa18-radar-sim` | **Date**: 2026-06-28

> This describes the **intended** developer workflow for the planned tech stack. The
> code scaffold itself is produced during `/speckit.implement` (after `/speckit.tasks`);
> this file is the design-time reference for how the project will run.

## Prerequisites

- **Node.js 18+** and npm (for Vite + Vitest tooling)
- A modern desktop browser (Chromium, Firefox, or WebKit)

## Install & run

```bash
npm install          # install dev dependencies (vite, vitest, typescript)
npm run dev          # start Vite dev server with HMR → http://localhost:5173
npm test             # run the Vitest unit suite (simulation core)
npm run build        # produce a static bundle in dist/
npm run preview      # serve the production build locally
```

`dist/` is fully static and can be hosted on any file server or GitHub Pages — no backend required.

## npm scripts (planned)

| Script | Purpose |
|--------|---------|
| `dev` | Vite dev server + hot reload |
| `build` | Type-check and bundle to `dist/` |
| `preview` | Serve the built bundle |
| `test` | Vitest unit tests (`tests/unit/`) |
| `test:watch` | Vitest in watch mode |

## Project layout (where to start reading)

1. **`src/sim/`** — the pure, deterministic core. Start at `world.ts` (`createWorld`, `step`, `view`) and `contracts/sim-core-api.md`. This is the bulk of the study-level fidelity and the unit-test target.
2. **`src/render/`** — Canvas 2D drawing of the radar attack format from the read-only `ViewModel`. Start at `scope.ts` + `symbology.ts`.
3. **`src/input/`** — maps keyboard/mouse to sim `Command`s. Start at `bindings.ts`.
4. **`src/app/`** — fixed-timestep `loop.ts` and the `MENU → BRIEF → RUN → DEBRIEF` `state.ts`.
5. **`src/scenarios/`** — declarative `*.json` scenarios validated against `contracts/scenario.schema.json`.

## Play loop (what the user does)

1. Pick a scenario from the menu → read the **brief** (situation, objectives, ROE).
2. **Search**: set range/azimuth/bars/antenna tilt; detect contacts in RWS. Designate a
   contact to build a single **L&S** without leaving search (AIM-120 employable); designate
   it again — or SCS toward the radar — to **STT-lock** it. Toggle **LTWS** (DATA) to keep
   ranked SA trackfiles on all contacts while searching.
3. **Sort & ID**: slew the TDC cursor, read range/bearing/alt/closure, interrogate IFF.
4. **Track**: go TWS for multiple track files; designate the priority target (L&S); STT-lock if needed.
5. **Engage**: select a weapon, confirm the **shoot cue** (valid WEZ), commit; **support** the shot to impact (hold STT for the semi-active missile); watch the TTI countdown.
6. **Assess**: kill/miss feedback; avoid firing on friendly/neutral contacts.
7. Scenario ends on objectives met / timeout / ownship lost → **debrief** with score breakdown.

## Default controls (planned, rebindable)

| Action | Binding |
|--------|---------|
| Slew acquisition cursor (TDC) | Mouse move / `W` `A` `S` `D` |
| Designate / lock | Left click / `Enter` |
| Undesignate | Right click / `Backspace` |
| AACQ / lock L&S (SCS-right) | `R` |
| Spotlight (SP) — narrow fast scan on cursor | `V` |
| Toggle radar mode RWS/TWS | `Tab` / MFD MODE |
| Toggle LTWS (DATA) | MFD DATA |
| Toggle PRF INTL/HIGH/MED | MFD PRF |
| Toggle MAN/AUTO scan centering | `G` |
| Toggle raw search HIT bricks | `J` |
| Range scale up / down | `]` / `[` / MFD RNG+/RNG- |
| Azimuth width up / down | `.` / `,` / MFD AZ |
| Bars cycle | `B` / MFD bars button |
| Antenna elevation up / down | `PageUp` / `PageDown` / mouse wheel |
| Interrogate IFF | `E` |
| Select weapon | `Q` |
| Commit weapon | `Space` |
| DEFEND (countermeasures) | `C` |
| Pause / resume | `P` |
| Time acceleration x1/x2/x4/x8 | `1` / `2` / `3` / `4` |
| Controls legend | `L` |
| Colorblind-safe symbology | `K` |
| Audio cues | `M` |

## Validating the build

- `npm test` must pass — the unit suite covers geometry (range/bearing/closure/aspect), scan/detection gating, track lifecycle (coast/drop/gimbal/notch), WEZ cues, engagement assessment, identification, and scoring.
- A quick manual smoke: `npm run dev`, load the training scenario, and confirm you can detect → ID → track → engage a single hostile end-to-end (maps to SC-003).
