# Phase 0 Research: F/A-18 Radar Operator Simulator

**Feature**: `001-fa18-radar-sim` | **Date**: 2026-06-28

This document records the technical and domain decisions that resolve the Technical Context. All domain content is derived from **publicly available, unclassified** descriptions of the F/A-18 and its air-to-air radar; no classified data or exact weapon-system performance figures are used or required.

---

## 1. Rendering technology

- **Decision**: HTML5 **Canvas 2D**.
- **Rationale**: The radar attack format is essentially 2D vector symbology (rings, scan lines, bricks, track glyphs, text readouts) redrawn each frame. Canvas 2D gives immediate-mode drawing, crisp text, and trivial coordinate transforms with no shader/asset pipeline. Performance is ample for tens of contacts at 60 fps.
- **Alternatives considered**: *WebGL* — overkill, adds shader/build complexity for no visual benefit at this scale. *SVG/DOM* — convenient for static symbols but heavy when fully redrawing a scanning scope every frame. *Pixi/three.js* — frameworks the user explicitly wanted to avoid ("vanilla TS + Canvas").

## 2. Build tooling

- **Decision**: **Vite** with a TypeScript template; static build output.
- **Rationale**: Near-zero-config dev server with instant HMR, native TS handling, and a simple static `dist/` build. It is a build tool, not a UI framework, so it stays within the "vanilla" constraint. Pairs natively with Vitest.
- **Alternatives considered**: *Plain `tsc` + manual bundling* — more moving parts, no HMR. *esbuild alone* — fast but more wiring for dev ergonomics. *Webpack* — heavier and slower to configure.

## 3. Test framework

- **Decision**: **Vitest** for unit tests of the simulation core.
- **Rationale**: Shares Vite config/transform, runs TS directly, fast watch mode. The pure, DOM-free `src/sim/` is highly unit-testable (deterministic math and state machines).
- **Alternatives considered**: *Jest* — works but needs extra TS/ESM config. *No tests* — rejected; the fidelity claims (SC-002, SC-007) demand verifiable logic.

## 4. Game loop & determinism

- **Decision**: **Fixed-timestep accumulator** (simulate at a constant 60 Hz) with render interpolation; a single **seeded PRNG** drives all stochastic elements (detection rolls, AI jitter).
- **Rationale**: Deterministic, reproducible runs enable reliable unit tests, replay/debug, and consistent scoring (SC-005). Fixed step decouples physics from frame rate.
- **Alternatives considered**: *Variable timestep from `requestAnimationFrame` delta* — simpler but non-deterministic and brittle for missile/track integration. *`Math.random()` directly* — non-reproducible; rejected.

## 5. Units, coordinates & time

- **Decision**: Internal SI-ish domain units — distance in **nautical miles (nm)** and **feet (ft)**, speed in **knots**, angles in **degrees** (converted to radians only inside math). A flat-earth **local tangent plane** (x = east, y = north, alt = up) centered on ownship for the engagement bubble; the radar scope applies an ownship-heading-up transform for display.
- **Rationale**: Matches the operator's mental model and on-scope readouts (nm, ft, kn, degrees) while keeping geometry simple and accurate enough at intercept ranges (≤160 nm). Flat-earth is acceptable at these scales and the chosen fidelity bar.
- **Alternatives considered**: Full geodetic/ECEF — unnecessary complexity for a single-bubble trainer.

## 6. Radar modes in scope

- **Decision**: Model four air-to-air mode families:
  - **RWS (Range While Search)** — raw search returns ("bricks") with hit history; no persistent track identity.
  - **TWS (Track While Scan)** — maintains multiple persistent track files while scanning; supports multiple active-missile shots.
  - **STT (Single Target Track)** — dedicated lock on one target; high-quality continuous track; required for the semi-active weapon to impact; triggers a target "spike."
  - **ACM (Air Combat Maneuvering)** — close-range auto-acquisition sub-modes (Boresight, Vertical, Wide) for within-visual-range pickup.
- **Rationale**: These are the publicly documented core air-to-air modes and exactly cover the spec's detect→track→engage loop (FR-002, FR-007, FR-008, FR-018).
- **Alternatives considered**: Velocity Search, RAID/expand, air-to-ground modes — deferred/out of scope to keep v1 focused.

## 7. Scan geometry & frame-time model

- **Decision**: Represent the scan as an **azimuth sector × elevation bar stack** at a commanded antenna tilt. Frame (refresh) time scales with `azimuth_width × bar_count`; only contacts whose true range/azimuth/altitude fall inside the swept volume on a given frame are eligible for detection.
- **Rationale**: Reproduces the core operator trade-off — wider/taller scans see more volume but update more slowly — central to FR-004/FR-005/FR-006 and SC-002.
- **Alternatives considered**: Instantaneous "see everything" detection — rejected as it removes the defining skill of the trainer.

## 8. Detection model

- **Decision**: Detection = **geometric gate** (inside swept volume) **then a simplified probability** as a function of range, a coarse RCS class, and aspect, sampled by the seeded PRNG with hit-history smoothing.
- **Rationale**: Yields believable fade-in/fade-out and range-dependent pickup without classified radar-range-equation data. Tunable per scenario difficulty.
- **Alternatives considered**: Hard range cutoff (binary) — visually unconvincing; full radar range equation — needs non-public constants.

## 9. Track files: lifecycle, gimbal, notch

- **Decision**: Track files transition `SEARCH → TRACKED → (COASTING) → DROPPED`, with `STT` as a dedicated locked state. Tracks **coast** (extrapolate) briefly when updates stop, then drop. **Gimbal limits** (azimuth/elevation) break STT/lock when exceeded. A **Doppler-notch** filter drops/fades tracks whose closure (range-rate) approaches zero (beam aspect).
- **Rationale**: Directly implements FR-012 and the spec edge cases (coast, gimbal, notch), which are key study-level behaviors operators must anticipate.
- **Alternatives considered**: Permanent tracks once acquired — removes essential realism.

## 10. Weapons & weapon-employment zones (WEZ)

- **Decision**: Three representative weapons with distinct procedures:
  - **Active BVR missile (AIM-120-like)** — fire-and-forget; launchable from TWS against multiple tracks; goes active near the target.
  - **Semi-active BVR missile (AIM-7-like)** — requires a **maintained STT** illumination to impact; dropping the lock fails the shot.
  - **IR WVR missile (AIM-9-like)** — short-range, via ACM acquisition.
  WEZ is modeled as **Rmax / Rne (no-escape) / Rmin** derived from range, closure, and target aspect (approximated, not classified). A valid-shot cue and a break-X (min-range) cue are presented.
- **Rationale**: Captures the procedural differences the spec requires (FR-013/FR-014/FR-015/FR-016) — especially "support the semi-active shot to impact" vs "fire-and-forget the active shot."
- **Alternatives considered**: Single generic weapon — loses the core procedural contrast; exact kinematic missile fly-out — more than needed for v1 (a parametric TTI + assessment suffices).

## 11. Symbology fidelity

- **Decision**: **Simplified-but-faithful** symbology: RWS hit bricks with aging; TWS track blocks carrying altitude/heading and an **allegiance fill** (hostile / friend / unknown / neutral); the **Launch & Steering (L&S)** and **Designated Target (DT)** marks; acquisition/**TD box** cursor; **ASE/steering** cue, **shoot** cue, and **break-X**; range rings, azimuth scan lines, antenna-elevation caret, and a bullseye reference. Layout follows the public description of the radar attack format with ownship at the bottom, heading-up.
- **Rationale**: Recognizable to subject-matter reviewers (SC-007) without reproducing proprietary artwork or classified detail.
- **Alternatives considered**: Pixel-exact replica of a specific cockpit display — risks copying proprietary assets and over-fitting; arcade icons — fails the study-level bar.
- **Observed reference (user-provided RWS screenshot, 2026-06-28)**: confirms the concrete label set `render/symbology.ts` should reproduce — mode/scan labels (`RWS`, `4B` bar count, `SIL` emission, `MED` PRF, `OPR`), range-scale numerals (`80` top to `0` bottom) with a half-range tick, weapon count (`AM 3` = AMRAAM remaining), amber **elevation carets** with altitude (e.g., `29`) at half/full range, green un-tracked **search bricks**, a **Launch & Steering** target as a colored star with **Mach + altitude** (`0.9 ^ 11`) and an aspect/vector line, a **Designated Target** diamond (`1.1 <> 13`) beside the **AMRAAM dynamic-launch-zone (DLZ) staple** and a **closure** (`Vc`) readout (e.g., `680 >`), the antenna/cursor azimuth-range readout (`229/11`), lower **BRA** (`BRA 310/50`) and bullseye numerics, and ownship Mach/altitude (`M 0.6`, `7`) at lower-left. Color convention: green = raw/undesignated returns, amber = designated/system data, red = hostile L&S. These are concrete acceptance targets for the renderer.

## 12. Scenario format & authoring

- **Decision**: Declarative **JSON** scenario files validated against a JSON Schema (`contracts/scenario.schema.json`): ownship init, contact list (with routes/behaviors and truth allegiance), objectives, ROE, difficulty, briefing text, time limit, and terminal conditions.
- **Rationale**: Data-driven scenarios make content authoring and balancing independent of code (FR-019), and a schema enforces validity at load.
- **Alternatives considered**: Hard-coded scenarios in TS — faster initially but couples content to code and resists user authoring.

## 13. Scoring model

- **Decision**: Per-objective pass/fail plus weighted metrics: time-to-detect, identification accuracy, ROE compliance (fratricide is a hard penalty), intercepts completed, weapons economy, and survival — aggregated to a total (FR-021, SC-004).
- **Rationale**: Encodes the spec's measurable outcomes and makes the debrief actionable.

## 14. Persistence

- **Decision**: `localStorage` with a versioned key namespace for best scores, completed scenarios, and settings/keybindings.
- **Rationale**: Zero-backend, offline; honors the "no accounts/server" assumption.
- **Alternatives considered**: IndexedDB — unnecessary for small records; backend — explicitly out of scope.

---

## Open questions

None. The two scope-defining decisions (study-level fidelity; intercept-training core loop) were resolved with the user before specification, and the technology direction (TypeScript + Canvas) was confirmed before planning. No `NEEDS CLARIFICATION` markers remain.
