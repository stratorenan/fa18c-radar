# Phase 1 Data Model: F/A-18 Radar Operator Simulator

**Feature**: `001-fa18-radar-sim` | **Date**: 2026-06-28

Entities are grouped into **truth** (the real world the sim integrates), **sensor** (what the radar produces), **operator/engagement** (player-facing state), and **session** (scenario, scoring, persistence). Units: nm, ft, knots, degrees. The simulation core (`src/sim/`) owns all of these; the renderer receives a derived, read-only view-model.

---

## Value types

| Type | Fields | Notes |
|------|--------|-------|
| `Vec3` | `x, y, alt` | Local tangent plane: x = east (nm), y = north (nm), alt = feet. |
| `Allegiance` | enum `FRIEND \| HOSTILE \| NEUTRAL \| UNKNOWN` | Truth uses FRIEND/HOSTILE/NEUTRAL; operator ID may be UNKNOWN until resolved. |
| `RadarMode` | enum `RWS \| TWS \| STT \| ACM_BORE \| ACM_VERT \| ACM_WIDE` | Air-to-air mode families. |
| `Guidance` | enum `ACTIVE \| SEMI_ACTIVE \| IR` | Drives employment procedure. |

---

## Truth entities

### Aircraft (truth contact)
The real state of an aircraft in the bubble. **Hidden** from the operator except through sensor returns.

| Field | Type | Rules |
|-------|------|-------|
| `id` | string | Unique within scenario. |
| `allegiance` | `FRIEND \| HOSTILE \| NEUTRAL` | Ground truth (never UNKNOWN). |
| `type` | string | e.g., fighter/bomber/airliner; sets default RCS class & behavior. |
| `rcsClass` | enum `SMALL \| MEDIUM \| LARGE` | Feeds detection probability. |
| `iffResponds` | boolean | Whether IFF interrogation returns friendly. |
| `position` | `Vec3` | Integrated each tick. |
| `headingDeg` | number | 0–359, north-referenced. |
| `speedKn` | number | ≥ 0. |
| `behaviorId` | string | Reference into `behaviors` (route/reactions). |
| `alive` | boolean | False after a successful engagement; stops integrating. |

**State transitions**: `alive: true → false` on assessed kill (removed from picture next tick).

### Ownship
Player aircraft. Maneuvering is abstracted to operator-selectable actions.

| Field | Type | Rules |
|-------|------|-------|
| `position` | `Vec3` | |
| `headingDeg` | number | Adjustable via crank/turn commands. |
| `speedKn` | number | |
| `maneuver` | enum `HOT \| CRANK_L \| CRANK_R \| NOTCH \| EXTEND` | Selected intercept geometry action. |

---

## Sensor entities

### ContactReturn (per-frame raw hit)
Ephemeral output of a scan frame; consumed by detection/track logic and (in RWS) drawn directly.

| Field | Type | Rules |
|-------|------|-------|
| `aircraftId` | string | Internal link to truth (not exposed to operator UI). |
| `rangeNm` | number | From ownship. |
| `azimuthDeg` | number | Relative to ownship heading (− left / + right). |
| `elevationDeg` | number | Relative to boresight. |
| `closureKn` | number | Closure velocity (`Vc`); positive = closing, near zero = Doppler notch risk. |
| `strength` | number 0–1 | Detection confidence this frame. |
| `frameTime` | number | Sim time of the sweep that produced it. |

**Validation**: emitted only if the contact lies inside the current swept volume, **passes the detection probability roll**, and is **not in the Doppler notch** (|closure| below the PRF-dependent notch half-width — beaming / near-zero-closure contacts paint no bricks). The detection roll is modulated by the selected **PRF** (`RadarState.prf`): HI extends effective range and favors hot/high-closure aspect (weak at the beam, nearly blind to the cold tail), MED trades range for all-aspect coverage, and INTL interleaves as the neutral baseline.

### TrackFile (operator-visible track)
Persistent estimate the radar maintains for a contact (TWS/STT). The bridge between raw returns and operator decisions.

| Field | Type | Rules |
|-------|------|-------|
| `trackId` | string | Stable id assigned at track init. |
| `sourceAircraftId` | string \| null | Internal association; null if track is spurious/lost. |
| `state` | enum `TRACKED \| COASTING \| STT \| DROPPED` | See lifecycle. |
| `estPosition` | `Vec3` | Filtered estimate. |
| `estHeadingDeg` | number | |
| `estSpeedKn` | number | |
| `estClosureKn` | number | |
| `idState` | `Allegiance` | UNKNOWN until identified (FR-010). |
| `dlIdState` | `Allegiance \| null` | Off-board/datalink identity when the scenario enables MSI-style datalink. |
| `designation` | enum `NONE \| DT \| L_AND_S` | Designated Target / Launch & Steering. |
| `lastUpdateTime` | number | Drives coast/drop aging. |
| `quality` | number 0–1 | Track confidence; lower while coasting. |

**State transitions (track lifecycle)**:
```
raw return ──designate/LTWS/TWS──▶ TRACKED ──lock──▶ STT
TRACKED ──no updates > t_coast──▶ COASTING ──updates resume──▶ TRACKED
COASTING ──no updates > t_drop──▶ DROPPED
STT ──gimbal-exceeded | notch | break──▶ TRACKED or DROPPED (+ operator alert)
any ──contact killed──▶ DROPPED
```

---

## Operator / engagement entities

### RadarState
Current configuration and operator selections for the radar.

| Field | Type | Rules |
|-------|------|-------|
| `mode` | `RadarMode` | Mode transitions validated (e.g., STT requires a designated track). |
| `rangeScaleNm` | enum `5 \| 10 \| 20 \| 40 \| 80 \| 160` | Display + scan range. |
| `azHalfWidthDeg` | enum `±10 \| ±20 \| ±30 \| ±40 \| ±70` | Selected azimuth half-width (20°/40°/60°/80°/140° total scan). |
| `bars` | enum `1 \| 2 \| 4 \| 6` | Elevation bars. |
| `antennaElevDeg` | number | Manual tilt, clamped to gimbal. |
| `cursor` | `{ rangeNm, azimuthDeg }` | TDC acquisition cursor. |
| `prf` | enum `INTL \| HIGH \| MED` | Pulse-repetition-frequency selection; modulates the detection roll's effective range and aspect sensitivity (see RawSearchReturn validation). |
| `lsTrackId` | string \| null | Current Launch & Steering target. |
| `lockedTrackId` | string \| null | STT target, if any. |
| `sttReturnMode` | enum `RWS \| TWS` | Search mode to restore when an STT lock breaks (recorded when STT is entered). |
| `ltws` | boolean | Latent Track-While-Scan: when on, RWS maintains ranked SA trackfiles (up to 10) for all detected contacts without weapon-quality upkeep; off = search + L&S only. |
| `spotlight` | boolean | Spotlight (SP): when on in RWS, the scan narrows (±10°, 2 bars) and locks its center to the TDC cursor for a rapid local refresh. |
| `scanAzHalfWidthDeg` | derived number | Effective currently swept half-width; equals `azHalfWidthDeg` except RWS Spotlight, where it is ±10°. |
| `scanClock` | number | Progress through the current frame sweep. |

**Validation/transitions**: `frameTime = f(azWidthDeg, bars)`; entering `STT` requires a valid `lockedTrackId`; exceeding gimbal forces exit from STT.

### Weapon
Definition of an employable air-to-air weapon (data-driven).

| Field | Type | Rules |
|-------|------|-------|
| `id` | string | |
| `name` | string | Display label. |
| `guidance` | `Guidance` | ACTIVE / SEMI_ACTIVE / IR. |
| `rMaxRefNm` | number | Reference max range (head-on, co-altitude). |
| `rNeRefNm` | number | Reference no-escape range. |
| `rMinNm` | number | Minimum/arming range (break-X). |
| `supportRequirement` | enum `NONE \| STT_TO_IMPACT \| ACTIVE_HANDOFF` | Procedure after launch. |
| `rounds` | number | Remaining loadout. |

### WEZ (derived, not stored)
Computed each tick for the L&S target: effective `rMax`, `rNe`, `rMin` scaled by closure and aspect; yields `shootCue` (in valid zone) and `breakX` (inside rMin). Implements FR-014.

### Engagement
A live or resolved weapon employment.

| Field | Type | Rules |
|-------|------|-------|
| `id` | string | |
| `attacker` | enum `OWNSHIP \| HOSTILE` | HOSTILE engagements are launched by AI against ownship (drive RWR + defense). |
| `weaponId` | string | |
| `targetTrackId` | string \| null | Ownship engagements: a designated track. HOSTILE engagements: target is ownship (null). |
| `launchTime` | number | |
| `launchParams` | `{ rangeNm, aspectDeg, closureKn }` | Snapshot for assessment. |
| `state` | enum `LAUNCHED \| SUPPORTING \| TERMINAL_HIT \| TERMINAL_MISS \| ABORTED` | See lifecycle. |
| `ttiSec` | number | Time-to-impact countdown. |
| `supportMaintained` | boolean | For SEMI_ACTIVE: STT held to impact? |
| `roeViolation` | boolean | True if target was FRIEND/NEUTRAL (FR-017). |

**State transitions (engagement lifecycle)**:
```
LAUNCHED ──guidance handoff──▶ SUPPORTING ──tti=0 & in-envelope & support ok──▶ TERMINAL_HIT
SUPPORTING ──support lost (semi-active) | target defeats WEZ──▶ TERMINAL_MISS
LAUNCHED/SUPPORTING ──target killed by other shot | operator abort──▶ ABORTED
```

### ThreatWarning (RWR)
Operator-facing indication derived from hostile sensors/engagements (FR-026).

| Field | Type | Rules |
|-------|------|-------|
| `bearingDeg` | number | Relative bearing to the emitter/threat. |
| `level` | enum `SEARCH \| LOCK \| LAUNCH` | Escalation; `LAUNCH` implies an inbound weapon. |
| `sourceAircraftId` | string \| null | Sim-internal; not exposed to the operator. |

### IdentificationSource
How a track's `idState` is resolved (FR-010).

| Field | Type | Rules |
|-------|------|-------|
| `kind` | enum `IFF \| OFFBOARD \| BEHAVIOR` | IFF interrogation, AWACS/datalink declaration, or behavior/parameters. |
| `result` | `Allegiance` | Contribution toward the resolved identity. |

> **Time control is app-level, not world state.** Pause and time-acceleration (FR-029) are handled by
> the app loop (`src/app/`) by varying how many fixed sim ticks run per real second; the simulation
> world only ever advances by a fixed `dt`, so determinism is preserved regardless of the time factor.

---

## Session entities

### Scenario
Declarative exercise definition (validated against `contracts/scenario.schema.json`).

| Field | Type | Rules |
|-------|------|-------|
| `id` | string | Unique. |
| `title` | string | |
| `difficulty` | enum `TRAINING \| STANDARD \| ADVANCED` | Scales detection/AI. |
| `brief` | string | Situation + objectives + ROE shown pre-run (FR-020). |
| `roe` | `{ engageUnknown: boolean, requirePositiveId: boolean }` | Engagement rules. |
| `ownship` | `{ position, headingDeg, speedKn, loadout: Weapon[] }` | Initial ownship + weapons. |
| `contacts` | `Aircraft[]` | Initial truth picture. |
| `objectives` | `Objective[]` | Win/score conditions. |
| `timeLimitSec` | number | Terminal time condition. |
| `terminal` | `{ onAllObjectives: 'WIN', onTimeout: 'END', onOwnshipLost: 'LOSE' }` | FR-022. |

### Objective

| Field | Type | Rules |
|-------|------|-------|
| `id` | string | |
| `type` | enum `DETECT_ALL_HOSTILES \| ID_CONTACTS \| KILL_HOSTILES \| NO_FRATRICIDE \| SURVIVE` | |
| `params` | object | Type-specific (e.g., target ids, count). |
| `weight` | number | Contribution to total score. |

### ScoreRecord (debrief output + persisted)

| Field | Type | Rules |
|-------|------|-------|
| `scenarioId` | string | |
| `perObjective` | `{ id, passed, points }[]` | FR-020. |
| `metrics` | `{ timeToDetectSec, idAccuracyPct, fratricideCount, intercepts, weaponsUsed, survived }` | FR-021. |
| `totalScore` | number | Aggregated. |
| `timestamp` | number | For best-score persistence. |

### Settings (persisted)

| Field | Type | Rules |
|-------|------|-------|
| `keybindings` | map | Override defaults. |
| `audioEnabled` | boolean | Optional cues (research §default off-ok). |
| `schemaVersion` | number | For `localStorage` migration. |

---

## Relationships

```
Scenario 1───* Aircraft (truth)         Scenario 1───* Objective
Aircraft 1───0..1 TrackFile (via sourceAircraftId, sim-internal)
RadarState 0..1───* TrackFile (designations: L&S, DT, locked)
TrackFile 1───0..* Engagement (as target)
Weapon   1───0..* Engagement
Scenario 1───1 ScoreRecord (produced at end) ───persist──▶ localStorage
```

## Cross-cutting validation rules

- A TrackFile may be designated `L_AND_S` for at most one track at a time.
- `STT` mode requires exactly one `lockedTrackId`; losing it exits STT and alerts the operator.
- An Engagement may only be created against a **designated** track inside a valid WEZ (or the attempt is flagged, not scored as valid — edge case "weapon out of envelope").
- Engaging a track whose `sourceAircraft.allegiance ∈ {FRIEND, NEUTRAL}` sets `roeViolation = true` and a fratricide penalty (FR-017, SC-004).
- All randomness flows through the single seeded PRNG to preserve determinism (SC-005).
- A `HOSTILE` engagement targets ownship; when its time-to-impact reaches zero and it has not been defeated (ownship not in a successful notch/drag geometry), ownship is lost and the scenario ends as a loss (FR-028).
- When a scenario's ROE sets `requirePositiveId`, an engagement against a track is valid only after the track's `idState` is resolved to `HOSTILE` (FR-010).
