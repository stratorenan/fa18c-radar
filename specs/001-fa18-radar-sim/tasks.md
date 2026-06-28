# Tasks: F/A-18 Radar Operator Simulator (Study-Level Intercept Trainer)

**Input**: Design documents from `specs/001-fa18-radar-sim/`
**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/ (scenario.schema.json, sim-core-api.md), quickstart.md

**Tests**: Unit tests for the simulation core (`src/sim/`) are **MANDATORY and test-first** per Constitution Principle II (NON-NEGOTIABLE). They are written before/with the corresponding logic and must fail first. UI/render code is validated by manual smoke (quickstart.md).

**Organization**: Tasks are grouped by user story (US1–US4, priority order) so each story is an independently testable increment.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependency on an incomplete task)
- **[Story]**: US1/US2/US3/US4 (setup, foundational, and polish tasks have no story label)
- Every task includes an exact file path.

## Path Conventions

Single static web project at repository root: `src/` (app/sim/render/input/ui/scenarios/persistence) and `tests/unit/`, per plan.md.

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Project initialization, tooling, and the boundary that protects the pure sim core.

- [X] T001 Create the project directory tree per plan.md (`src/app/`, `src/sim/`, `src/sim/radar/`, `src/sim/weapons/`, `src/render/`, `src/input/`, `src/ui/`, `src/scenarios/`, `src/persistence/`, `tests/unit/`) at the repository root
- [X] T002 Initialize TypeScript (strict) + Vite + Vitest in `package.json`, `tsconfig.json`, `vite.config.ts` with scripts `dev`/`build`/`preview`/`test`/`test:watch`
- [X] T003 [P] Configure ESLint + Prettier and add a module-boundary rule forbidding `src/sim/**` from importing `src/render`, `src/input`, `src/ui`, or browser globals (`window`/`document`/`performance`) — enforces Constitution Principle I, in `.eslintrc.cjs`
- [X] T004 [P] Create `index.html` (full-window canvas host) and `src/main.ts` bootstrap stub that mounts the canvas and a loop placeholder
- [X] T005 [P] Define art-direction theme tokens in `src/render/theme.ts`: phosphor-green background/strokes, amber system/designated data, red hostile, monospaced character-generator font stack, line weights, and glow parameters (per research.md §11)

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: The deterministic core, loop, scenario loading, canvas frame, and input plumbing every user story needs.

**⚠️ CRITICAL**: No user story work begins until this phase is complete.

- [X] T006 [P] Implement a seeded deterministic PRNG in `src/sim/rng.ts` (pure core utility built from the seed in `createWorld`)
- [X] T007 [P] Unit test PRNG reproducibility (same seed → same sequence) in `tests/unit/rng.test.ts`
- [X] T008 [P] Implement units & conversions (nm/ft/kn/deg/rad) in `src/sim/units.ts`
- [X] T009 [P] Unit test unit conversions in `tests/unit/units.test.ts`
- [X] T010 [P] Implement geometry math (`Vec3`, bearing/range/closure/aspect, ownship tangent-plane transforms) in `src/sim/math.ts`
- [X] T011 [P] Unit test geometry math (range/bearing/closure/aspect cases) in `tests/unit/math.test.ts`
- [X] T012 Define sim-core public types (`Command`, `SimEvent`, `ViewModel`, `Allegiance`, `RadarMode`, `Guidance`) in `src/sim/types.ts` exactly per `contracts/sim-core-api.md`
- [X] T013 Implement `World` plus `createWorld`/`step`/`view` skeleton (fixed `dt`, command drain, event collection, immutable view-model) in `src/sim/world.ts` (depends on T012)
- [X] T014 [P] Implement truth-aircraft kinematics integration (position/heading/speed, alive flag) in `src/sim/aircraft.ts`
- [X] T015 [P] Implement scripted AI behaviors base (routes + crank/defend/employ hooks) in `src/sim/behaviors.ts`
- [X] T016 Implement scenario types + JSON loader/validator against `contracts/scenario.schema.json` in `src/sim/scenario.ts` (depends on T012)
- [X] T017 [P] Unit test scenario validation with valid and invalid fixtures in `tests/unit/scenario.test.ts`
- [X] T018 Implement the fixed-timestep app loop with pause + time-acceleration (varying ticks/real-second, never `dt`) in `src/app/loop.ts` (depends on T013)
- [X] T019 [P] Unit test that simulation outcomes are identical across time-acceleration factors (determinism) in `tests/unit/loop.test.ts`
- [X] T020 Implement the app state machine `MENU → BRIEF → RUN → DEBRIEF` in `src/app/state.ts`
- [X] T021 Implement the Canvas DDI base frame (bezel + OSB legend slots, range rings, scan line, scale numerals, heading-up transform) in `src/render/ddi.ts` using theme tokens
- [X] T022 [P] Implement input plumbing: device events → `Command` mapping with default keybindings in `src/input/controls.ts` and `src/input/bindings.ts`

**Checkpoint**: Deterministic core steps, a scenario loads, the loop runs with pause/time-accel, and a blank DDI frame renders — user stories can begin.

---

## Phase 3: User Story 1 - Operate the radar and build the air picture (Priority: P1) 🎯 MVP

**Goal**: An operable RWS scope where the player configures the scan and detects/read contacts accurately.

**Independent Test**: Load a search scenario; adjust range/azimuth/bars/antenna tilt and confirm contacts appear as accurate raw returns whose range/bearing/altitude/closure match truth, and that out-of-volume contacts are not shown (spec US1, SC-001, SC-002).

### Tests for User Story 1 (test-first, MUST fail before implementation) ⚠️

- [X] T023 [P] [US1] Unit test scan-volume geometry + frame-time model (azimuth width × bars affects coverage/refresh) in `tests/unit/scan.test.ts`
- [X] T024 [P] [US1] Unit test detection gating + probability + hit-history (in-volume vs out, range/RCS/aspect) in `tests/unit/detection.test.ts`

### Implementation for User Story 1

- [X] T025 [US1] Implement `RadarState` + RWS mode + config commands (`SET_MODE`/`SET_RANGE`/`SET_AZ_WIDTH`/`SET_BARS`/`SET_ANTENNA_ELEV`/`SLEW_CURSOR`) in `src/sim/radar/radar.ts` and `src/sim/radar/modes.ts`
- [X] T026 [US1] Implement scan-volume geometry + frame-time model in `src/sim/radar/scan.ts`
- [X] T027 [US1] Implement detection (volume gating + range/RCS/aspect probability + hit history) in `src/sim/radar/detection.ts`
- [X] T028 [US1] Emit `rawReturns`, `radar`, and cursor readout (range/bearing/closure/alt) from `view()` in `src/sim/world.ts`
- [X] T029 [US1] Render the RWS attack format — green aging search bricks, scan line, amber antenna-elevation carets, TDC cursor/TD box, range-scale numerals — in `src/render/scope.ts` and `src/render/symbology.ts`
- [X] T030 [US1] Bind inputs (range/azimuth/bars/tilt/cursor slew) to radar commands in `src/input/controls.ts` and `src/input/bindings.ts`
- [X] T031 [US1] Author a US1 search sandbox scenario (several contacts at varied range/altitude) in `src/scenarios/training-search.json`

**Checkpoint**: A user can operate the scope and detect/read contacts — shippable MVP.

---

## Phase 4: User Story 2 - Identify and track threats (Priority: P2)

**Goal**: Maintain persistent TWS track files, STT-lock a priority target, and identify contacts via multiple sources.

**Independent Test**: From a built picture, switch to TWS and STT, confirm tracks persist with correct heading/speed/altitude, the L&S is designated, and identification (friendly/hostile/unknown) shows per contact (spec US2).

### Tests for User Story 2 (test-first) ⚠️

- [X] T032 [P] [US2] Unit test track lifecycle (init/update/coast/drop, gimbal break, Doppler notch) in `tests/unit/tracks.test.ts`
- [X] T033 [P] [US2] Unit test multi-source identification + positive-ID gating in `tests/unit/identification.test.ts`

### Implementation for User Story 2

- [X] T034 [US2] Implement track files + TWS multi-track + STT lock + coast/drop/gimbal/notch in `src/sim/radar/tracks.ts` (extend modes for TWS/STT in `src/sim/radar/modes.ts`)
- [X] T035 [US2] Implement designation (`DESIGNATE`/`UNDESIGNATE`/`STEP_LS`) → DT/L&S and `LOCK_ACQUIRED`/`LOCK_LOST` events in `src/sim/radar/radar.ts`
- [X] T036 [US2] Implement multi-source identification (IFF/off-board/behavior), `INTERROGATE_IFF`, `ID_RESOLVED`, and positive-ID gating in `src/sim/identification.ts`
- [X] T037 [US2] Add `tracks` (with `idState`, `designation`, `state`, `quality`) to the view-model in `src/sim/world.ts`
- [X] T038 [US2] Render TWS/STT symbology — track blocks with allegiance fill (green/amber/red), altitude/heading, L&S star, DT diamond, STT lock — in `src/render/symbology.ts`
- [X] T039 [US2] Bind inputs for designate/lock/cycle-L&S/interrogate in `src/input/controls.ts`
- [X] T040 [US2] Author a US2 identification scenario (mixed allegiances with IFF/declaration data) in `src/scenarios/training-id.json`

**Checkpoint**: US1 + US2 both work independently — identify and track multiple contacts, lock one.

---

## Phase 5: User Story 3 - Run an intercept and engage within ROE (Priority: P3)

**Goal**: Employ the correct weapon inside a valid WEZ, support it, assess the result, avoid fratricide — and survive hostile shots by reacting to RWR cues with defensive maneuvers.

**Independent Test**: In a mixed scenario, complete an intercept (designate hostile → valid WEZ → commit → support → scored result), confirm engaging a friendly is flagged, and defeat an inbound hostile missile via a timely notch/drag (spec US3, SC-004, SC-008).

### Tests for User Story 3 (test-first) ⚠️

- [X] T041 [P] [US3] Unit test WEZ (Rmax/Rne/Rmin vs aspect/closure, shoot cue, break-X) in `tests/unit/wez.test.ts`
- [X] T042 [P] [US3] Unit test engagement assessment (active fire-and-forget vs semi-active STT-to-impact; support lost → miss) in `tests/unit/engagement.test.ts`
- [X] T043 [P] [US3] Unit test hostile weapon employment + defensive defeat (notch/drag) + ownship loss on undefeated hit in `tests/unit/threats.test.ts`

### Implementation for User Story 3

- [X] T044 [US3] Implement weapons (active/semi-active/IR) with loadout/rounds in `src/sim/weapons/weapon.ts`
- [X] T045 [US3] Implement WEZ computation + shoot cue/break-X and `view().wez` in `src/sim/weapons/wez.ts`
- [X] T046 [US3] Implement engagement lifecycle (`SELECT_WEAPON`/`COMMIT_WEAPON`, launch/support/assess, TTI) + `WEAPON_LAUNCHED`/`ENGAGEMENT_ASSESSED` events in `src/sim/weapons/engagement.ts`
- [X] T047 [US3] Implement ROE enforcement + fratricide flagging (`roeViolation`) in `src/sim/weapons/engagement.ts` and `src/sim/identification.ts`
- [X] T048 [US3] Implement hostile weapon employment, RWR threat warnings, incoming missiles, and ownship hit/loss (`THREAT_WARNING`/`INCOMING_MISSILE`/`OWNSHIP_HIT`) in `src/sim/threats.ts`
- [X] T049 [US3] Implement defensive maneuvers (`SET_MANEUVER` crank/notch/extend) affecting own track and incoming-missile defeat in `src/sim/radar/tracks.ts` and `src/sim/threats.ts`
- [X] T050 [US3] Add `wez`/`rwr`/`incoming`/`engagements`/`ownship.alive` to the view-model in `src/sim/world.ts`
- [X] T051 [US3] Render the AMRAAM DLZ staple, shoot cue, break-X, TTI, `Vc` closure, and the RWR threat ring + incoming-missile cues in `src/render/symbology.ts` and `src/render/rwr.ts`
- [X] T052 [US3] Bind inputs for weapon select/commit and maneuvers (crank/notch/extend) in `src/input/controls.ts`
- [X] T053 [US3] Author an intercept scenario (hostile shooters + friendlies, positive-ID ROE) in `src/scenarios/intercept-basic.json`
- [X] T054 [P] [US3] Unit test ACM auto-acquisition (boresight/vertical/wide) lock-on and IR (AIM-9) within-visual-range employment in `tests/unit/acm.test.ts`
- [X] T055 [US3] Implement ACM close-range auto-acquisition modes (boresight/vertical/wide) and IR WVR employment for targets inside minimum BVR range (FR-018) in `src/sim/radar/acm.ts`, `src/sim/radar/modes.ts`, and `src/sim/weapons/engagement.ts`

**Checkpoint**: The full two-sided intercept loop works — engage hostiles, respect ROE, and defend to survive.

---

## Phase 6: User Story 4 - Select scenarios and review performance (Priority: P4)

**Goal**: Scenario selection, brief, scored debrief, persistence, and a guided onboarding intro.

**Independent Test**: Pick a scenario, read the brief, run it to a terminal condition, and get a debrief with per-objective results and a score breakdown; complete the guided intro without external docs (spec US4, SC-003, SC-005).

### Tests for User Story 4 (test-first) ⚠️

- [ ] T056 [P] [US4] Unit test objective evaluation + score breakdown (detect/ID/ROE/intercepts/weapons/survival) in `tests/unit/scoring.test.ts`

### Implementation for User Story 4

- [ ] T057 [US4] Implement objectives + scoring + `ScoreRecord`, `SCENARIO_ENDED`, and terminal conditions (win/timeout/ownship lost) in `src/sim/scoring.ts` and `src/sim/world.ts`
- [ ] T058 [US4] Implement the scenario-selection menu in `src/ui/menu.ts`
- [ ] T059 [US4] Implement the pre-mission brief (situation/objectives/ROE) in `src/ui/brief.ts`
- [ ] T060 [US4] Implement the post-mission debrief with per-objective and metric breakdown in `src/ui/debrief.ts`
- [ ] T061 [US4] Implement the guided intro tutorial (step prompts) and an always-available controls/symbology legend overlay in `src/ui/tutorial.ts` and `src/render/legend.ts`
- [ ] T062 [US4] Implement versioned `localStorage` persistence of best scores/progress/settings in `src/persistence/storage.ts`
- [ ] T063 [US4] Author the scenario set (training → standard → advanced) plus the tutorial scenario and an index in `src/scenarios/index.ts`

**Checkpoint**: The complete game — select, brief, fly the intercept, debrief, and persist — with onboarding.

---

## Phase 7: Polish & Cross-Cutting Concerns

**Purpose**: Fidelity finish, accessibility, performance, and validation across all stories.

- [ ] T064 [P] Apply the CRT/phosphor treatment (bloom, scanlines, vignette, bezel hardware) in `src/render/theme.ts` and `src/render/ddi.ts`
- [ ] T065 [P] Add a colorblind-safe symbology option (shape/label differentiation beyond green/amber/red) in `src/render/symbology.ts` and settings
- [ ] T066 [P] Add optional audio cues (radar tones, RWR launch warble) behind a setting in `src/audio/cues.ts`
- [ ] T067 Performance pass to hold 60 fps render / 60 Hz sim / <50 ms input on a typical laptop (SC-006)
- [ ] T068 [P] Add edge-case unit tests (closely-spaced groups, capacity overflow, time-accel near critical events) in `tests/unit/edgecases.test.ts`
- [ ] T069 [P] Write `README.md` with controls, art direction, and run/build/test instructions
- [ ] T070 Run quickstart.md validation (manual end-to-end smoke: detect → ID → track → engage → defend → debrief)

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: no dependencies.
- **Foundational (Phase 2)**: depends on Setup; **blocks all user stories**.
- **User Stories (Phases 3–6)**: each depends only on Foundational. Recommended order is priority order (US1 → US2 → US3 → US4); US3 builds naturally on US2's tracks/ID, and US4's scoring exercises all prior stories.
- **Polish (Phase 7)**: depends on the targeted user stories being complete.

### Story Dependencies

- **US1 (P1)**: independent after Foundational — the MVP.
- **US2 (P2)**: independent after Foundational; integrates with US1's radar/cursor.
- **US3 (P3)**: independent after Foundational; naturally uses US2 tracks/ID (designation, lock).
- **US4 (P4)**: independent after Foundational; its scoring measures behaviors delivered by US1–US3.

### Within Each Story

- Test tasks (sim-core) are authored first and must fail before implementation (Constitution II).
- Sim logic → view-model exposure → rendering → input binding → scenario data.

---

## Parallel Execution Examples

```text
# Foundational math/units/PRNG can be built in parallel:
T006 Seeded PRNG (src/app/rng.ts)        + T007 its test
T008 Units (src/sim/units.ts)            + T009 its test
T010 Geometry math (src/sim/math.ts)     + T011 its test

# User Story 1 — tests first, in parallel:
T023 scan.test.ts   +   T024 detection.test.ts
# then implementation T025–T031 (T025–T028 are sim, T029 render, T030 input, T031 data)

# User Story 3 — tests first, in parallel:
T041 wez.test.ts   +   T042 engagement.test.ts   +   T043 threats.test.ts
```

---

## Implementation Strategy

### MVP first (US1)

1. Complete Phase 1 (Setup) and Phase 2 (Foundational).
2. Complete Phase 3 (US1) → **STOP and validate**: operate the scope, detect and read contacts.
3. This is a demonstrable, shippable radar-operator MVP.

### Incremental delivery

- Add US2 → identify & track → demo.
- Add US3 → full two-sided intercept with defense → demo.
- Add US4 → scenarios, scoring, onboarding → demo.
- Apply Polish (Phase 7) once the targeted stories are in.

### Notes

- `[P]` tasks touch different files with no incomplete dependency.
- The simulation core stays DOM-free; rendering/input depend on it only through `contracts/sim-core-api.md`.
- Commit after each task or logical group.
