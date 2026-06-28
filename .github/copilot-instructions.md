<!-- SPECKIT START -->
## Active feature: 001-fa18-radar-sim

Plan: `specs/001-fa18-radar-sim/plan.md` (see also `research.md`, `data-model.md`,
`contracts/`, and `quickstart.md` in the same folder).

**Tech**: TypeScript (strict) + HTML5 Canvas 2D, bundled with Vite, unit-tested with
Vitest. Static site, no backend; `localStorage` for scores/settings.

**Architecture**: a framework-free, deterministic, fixed-timestep (60 Hz) simulation
core in `src/sim/` with **zero DOM dependencies** (the unit-test target), rendered by
`src/render/` from a read-only view-model, driven by `src/input/`, with menus/brief/
debrief in `src/ui/` and the loop/state machine in `src/app/`. All randomness flows
through one seeded PRNG to keep runs reproducible. The sim↔render boundary is the
contract in `contracts/sim-core-api.md`.

**Domain**: study-level F/A-18 air-to-air radar operation — RWS/TWS/STT/ACM modes,
accurate symbology, BVR intercept procedures (AIM-120/AIM-7/AIM-9), WEZ cues, and
scored scenarios. All content from unclassified public references; no classified data.
<!-- SPECKIT END -->

