# Contract: Simulation Core API

**Feature**: `001-fa18-radar-sim` | **Date**: 2026-06-28

This is the stable boundary between the **pure simulation core** (`src/sim/`) and everything browser-facing (`src/render/`, `src/input/`, `src/ui/`, `src/app/`). The core has **no DOM dependencies**, is **deterministic** given a seed and command stream, and exposes only the surface below. Renderer and input code depend on this contract, not on internal sim modules.

## Lifecycle

```ts
// Create a world from a validated scenario + seed.
function createWorld(scenario: Scenario, seed: number): World;

// Advance the simulation by a FIXED dt (seconds). Returns domain events
// produced during the tick (detections, warnings, launches, assessments,
// objective/terminal changes). Pure w.r.t. (state, commands, seed).
function step(world: World, dt: number, commands: Command[]): SimEvent[];

// Immutable, render-friendly projection of the current state.
// The renderer MUST treat this as read-only and MUST NOT mutate world.
function view(world: World): ViewModel;
```

The app loop calls `step` at a constant 60 Hz, draining queued input `commands` each tick, then calls `view` for rendering (with optional interpolation between the last two views).

## Commands (input → sim)

Commands are plain data (serializable for replay). The input layer translates device events into these; the sim validates and applies them.

```ts
type Command =
  // Radar configuration
  | { kind: 'SET_MODE'; mode: RadarMode }
  | { kind: 'SET_RANGE'; rangeNm: 5 | 10 | 20 | 40 | 80 | 160 }
  | { kind: 'SET_AZ_WIDTH'; halfWidthDeg: 10 | 20 | 30 | 40 | 70 }
  | { kind: 'SET_BARS'; bars: 1 | 2 | 4 | 6 }
  | { kind: 'SET_ANTENNA_ELEV'; deg: number }            // clamped to gimbal
  // Acquisition cursor (TDC)
  | { kind: 'SLEW_CURSOR'; dRangeNm: number; dAzDeg: number }   // relative TDC slew (keyboard)
  | { kind: 'SET_CURSOR'; rangeNm: number; azimuthDeg: number } // absolute TDC position (mouse)
  | { kind: 'DESIGNATE' }                                // designate under cursor → DT / L&S / STT per mode
  | { kind: 'UNDESIGNATE' }
  | { kind: 'STEP_LS' }                                  // cycle Launch & Steering target (TWS)
  | { kind: 'SET_DT2' }                                  // set secondary designated target in TWS
  | { kind: 'LOCK_STT' }                                 // SCS toward radar: AACQ / lock L&S
  | { kind: 'TOGGLE_SCAN_CENTER' }                       // AUTO/MAN scan centering
  | { kind: 'TOGGLE_HITS' }                              // show/hide raw search bricks
  | { kind: 'TOGGLE_PRF' }                               // INTL → HIGH → MED
  | { kind: 'TOGGLE_LTWS' }                              // RWS latent track-while-scan
  | { kind: 'TOGGLE_SPOTLIGHT' }                         // RWS spotlight scan
  // Identification
  | { kind: 'INTERROGATE_IFF' }                          // resolve idState for cursored/L&S track
  // Weapons
  | { kind: 'SELECT_WEAPON'; weaponId: string }
  | { kind: 'COMMIT_WEAPON' }                            // launch against L&S if valid WEZ
  | { kind: 'DEPLOY_COUNTERMEASURES' };                  // DEFEND action against inbound missiles
```

Invalid commands (e.g., `COMMIT_WEAPON` with no L&S target, or `SET_MODE: STT` with nothing designated) are rejected and surfaced as a `WARNING` event rather than throwing.

> **Self-defense** uses `DEPLOY_COUNTERMEASURES` as the abstracted **DEFEND** action. A timely command defeats inbound missiles; a late command lets them run to terminal. **Time control** (pause, time-acceleration) is deliberately **not** a sim command: the app loop (`src/app/loop.ts`) varies how many fixed sim ticks run per real second, so `step` always advances by a fixed `dt` and outcomes/determinism are unaffected (FR-029).

## Events (sim → app/render/ui)

```ts
type SimEvent =
  | { kind: 'CONTACT_DETECTED'; trackId: string }
  | { kind: 'TRACK_DROPPED'; trackId: string; reason: 'COAST' | 'GIMBAL' | 'NOTCH' | 'KILLED' }
  | { kind: 'ID_RESOLVED'; trackId: string; idState: Allegiance }
  | { kind: 'LOCK_ACQUIRED'; trackId: string }
  | { kind: 'LOCK_LOST'; trackId: string; reason: 'GIMBAL' | 'NOTCH' | 'BREAK' }
  | { kind: 'WEAPON_LAUNCHED'; engagementId: string; weaponId: string; targetTrackId: string }
  | { kind: 'ENGAGEMENT_ASSESSED'; engagementId: string; result: 'HIT' | 'MISS'; roeViolation: boolean }
  | { kind: 'THREAT_WARNING'; bearingDeg: number; level: 'SEARCH' | 'LOCK' | 'LAUNCH' }
  | { kind: 'INCOMING_MISSILE'; engagementId: string; bearingDeg: number; ttiSec: number }
  | { kind: 'OWNSHIP_HIT'; engagementId: string }
  | { kind: 'WARNING'; code: string; message: string }
  | { kind: 'OBJECTIVE_UPDATED'; objectiveId: string; passed: boolean }
  | { kind: 'COUNTERMEASURE' }
  | { kind: 'SCENARIO_ENDED'; outcome: 'WIN' | 'LOSE' | 'END' };
```

## ViewModel (sim → render)

A flat, read-only snapshot the renderer maps to symbology. It exposes **only what the operator can perceive** — truth allegiance is never leaked except through resolved `idState`.

```ts
interface ViewModel {
  time: number;
  radar: {
    mode: RadarMode;
    rangeScaleNm: number;
    azHalfWidthDeg: number;
    bars: number;
    antennaElevDeg: number;
    cursor: {
      rangeNm: number;
      azimuthDeg: number;
      readout: { rangeNm: number; bearingDeg: number; closureKn: number; altFt: number; rangeAmbiguous: boolean } | null;
      altHiK: number;
      altLoK: number;
    };
    scanAzimuthDeg: number;        // current sweep position, for the scan line
    scanAzHalfWidthDeg: number;    // effective sweep half-width; spotlight narrows this
    scanCenterAzDeg: number;
    scanCentering: 'MAN' | 'AUTO';
    frameTimeSec: number;
    showBricks: boolean;
    prf: 'INTL' | 'HIGH' | 'MED';
    ltws: boolean;
    spotlight: boolean;
  };
  rawReturns: ReadonlyArray<{      // RWS bricks (no identity)
    rangeNm: number; azimuthDeg: number; strength: number; freshness: number;  // freshness 0..1 (1 = newest hit)
  }>;
  tracks: ReadonlyArray<{          // TWS/STT plus RWS L&S/LTWS track files
    trackId: string;
    rangeNm: number; azimuthDeg: number; altFt: number;
    headingDeg: number; closureKn: number; speedKn: number;
    idState: Allegiance;           // UNKNOWN until identified
    dlIdState: Allegiance | null;  // off-board identity when datalink is available
    dlOnly: boolean;               // true when only datalink, not own radar, holds it
    designation: 'NONE' | 'DT' | 'L_AND_S';
    state: 'TRACKED' | 'COASTING' | 'STT';
    quality: number;
    rank: number | null;           // TWS/LTWS threat rank (1 = highest), up to 8
  }>;
  wez: { rAeroNm: number; rMaxNm: number; rNeNm: number; rMinNm: number; shootCue: boolean; inNoEscape: boolean; breakX: boolean } | null;
  dt2Wez: { rAeroNm: number; rMaxNm: number; rNeNm: number; rMinNm: number; shootCue: boolean; inNoEscape: boolean; breakX: boolean } | null;
  rwr: ReadonlyArray<{ bearingDeg: number; level: 'SEARCH' | 'LOCK' | 'LAUNCH' }>;
  incoming: ReadonlyArray<{ engagementId: string; bearingDeg: number; ttiSec: number }>;
  engagements: ReadonlyArray<{ engagementId: string; ttiSec: number; targetTrackId: string; progress: number; active: boolean; ttaSec: number }>;
  ownship: { headingDeg: number; speedKn: number; defending: boolean; weaponSelectedId: string | null; weaponLabel: string | null; alive: boolean };
  objectives: ReadonlyArray<{ id: string; label: string; passed: boolean }>;
}
```

## Determinism & testing contract

- `createWorld` + a fixed `(dt, commands[], seed)` sequence MUST produce identical `view`/event output across runs and platforms (Node and browser).
- All stochastic behavior (detection rolls, AI jitter) draws from the single seeded PRNG injected at `createWorld`.
- The core MUST NOT import from `render/`, `input/`, `ui/`, or any browser global (`window`, `document`, `performance`). This is what makes the Vitest unit suite possible.
