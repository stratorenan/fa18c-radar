/**
 * Public types for the simulation core, per contracts/sim-core-api.md.
 * These are plain data types (no behavior) shared across the boundary.
 * Units: distance nm, altitude ft, speed knots, angles degrees (north-referenced).
 */

export type Allegiance = 'FRIEND' | 'HOSTILE' | 'NEUTRAL' | 'UNKNOWN';

export type RadarMode = 'RWS' | 'TWS' | 'STT' | 'ACM_BORE' | 'ACM_VERT' | 'ACM_WIDE';

/** Pulse-repetition frequency mode. INTL interleaves HIGH/MED across scans. */
export type PrfMode = 'INTL' | 'HIGH' | 'MED';

export type Guidance = 'ACTIVE' | 'SEMI_ACTIVE' | 'IR';

export type RangeScaleNm = 5 | 10 | 20 | 40 | 80 | 160;
export type AzHalfWidthDeg = 10 | 20 | 30 | 40 | 70;
export type BarCount = 1 | 2 | 4 | 6;

/** Local tangent plane centered on the scenario origin: x = east (nm), y = north (nm), alt = ft. */
export interface Vec3 {
  x: number;
  y: number;
  alt: number;
}

/** Commands: input/app → sim. Plain serializable data (replayable). */
export type Command =
  | { kind: 'SET_MODE'; mode: RadarMode }
  | { kind: 'SET_RANGE'; rangeNm: RangeScaleNm }
  | { kind: 'SET_AZ_WIDTH'; halfWidthDeg: AzHalfWidthDeg }
  | { kind: 'SET_BARS'; bars: BarCount }
  | { kind: 'SET_ANTENNA_ELEV'; deg: number }
  | { kind: 'SLEW_CURSOR'; dRangeNm: number; dAzDeg: number }
  | { kind: 'SET_CURSOR'; rangeNm: number; azimuthDeg: number }
  | { kind: 'DESIGNATE' }
  | { kind: 'UNDESIGNATE' }
  | { kind: 'STEP_LS' }
  | { kind: 'SET_DT2' }
  | { kind: 'LOCK_STT' }
  | { kind: 'TOGGLE_SCAN_CENTER' }
  | { kind: 'TOGGLE_HITS' }
  | { kind: 'TOGGLE_PRF' }
  | { kind: 'TOGGLE_LTWS' }
  | { kind: 'TOGGLE_SPOTLIGHT' }
  | { kind: 'INTERROGATE_IFF' }
  | { kind: 'SELECT_WEAPON'; weaponId: string }
  | { kind: 'COMMIT_WEAPON' }
  | { kind: 'DEPLOY_COUNTERMEASURES' };

/** Events: sim → app/render/ui. */
export type SimEvent =
  | { kind: 'CONTACT_DETECTED'; trackId: string }
  | { kind: 'TRACK_DROPPED'; trackId: string; reason: 'COAST' | 'GIMBAL' | 'NOTCH' | 'KILLED' }
  | { kind: 'ID_RESOLVED'; trackId: string; idState: Allegiance }
  | { kind: 'LOCK_ACQUIRED'; trackId: string }
  | { kind: 'LOCK_LOST'; trackId: string; reason: 'GIMBAL' | 'NOTCH' | 'BREAK' }
  | { kind: 'WEAPON_LAUNCHED'; engagementId: string; weaponId: string; targetTrackId: string }
  | {
      kind: 'ENGAGEMENT_ASSESSED';
      engagementId: string;
      result: 'HIT' | 'MISS';
      roeViolation: boolean;
    }
  | { kind: 'THREAT_WARNING'; bearingDeg: number; level: 'SEARCH' | 'LOCK' | 'LAUNCH' }
  | { kind: 'INCOMING_MISSILE'; engagementId: string; bearingDeg: number; ttiSec: number }
  | { kind: 'OWNSHIP_HIT'; engagementId: string }
  | { kind: 'COUNTERMEASURE' }
  | { kind: 'WARNING'; code: string; message: string }
  | { kind: 'OBJECTIVE_UPDATED'; objectiveId: string; passed: boolean }
  | { kind: 'SCENARIO_ENDED'; outcome: 'WIN' | 'LOSE' | 'END' };

export interface RawReturnView {
  rangeNm: number;
  azimuthDeg: number;
  strength: number;
  /** Hit recency in 0..1 (1 = freshest); older hits in the history trail fade toward 0. */
  freshness: number;
}

export interface TrackView {
  trackId: string;
  rangeNm: number;
  azimuthDeg: number;
  altFt: number;
  headingDeg: number;
  closureKn: number;
  speedKn: number;
  idState: Allegiance;
  dlIdState: Allegiance | null;
  /** True when only the datalink holds this track (own radar has not detected it). */
  dlOnly: boolean;
  designation: 'NONE' | 'DT' | 'L_AND_S';
  state: 'TRACKED' | 'COASTING' | 'STT';
  quality: number;
  /** TWS threat-priority rank (1 = highest); null outside TWS or beyond the top 8. */
  rank: number | null;
}

/** Immutable projection of the world for the renderer. Only operator-perceivable data. */
export interface ViewModel {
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
    scanAzimuthDeg: number;
    /** Effective half-width currently swept by the antenna (spotlight narrows this below the selected azimuth). */
    scanAzHalfWidthDeg: number;
    scanCenterAzDeg: number;
    scanCentering: 'MAN' | 'AUTO';
    frameTimeSec: number;
    showBricks: boolean;
    prf: PrfMode;
    ltws: boolean;
    spotlight: boolean;
  };
  rawReturns: readonly RawReturnView[];
  tracks: readonly TrackView[];
  wez: { rAeroNm: number; rMaxNm: number; rNeNm: number; rMinNm: number; shootCue: boolean; inNoEscape: boolean; breakX: boolean } | null;
  dt2Wez: { rAeroNm: number; rMaxNm: number; rNeNm: number; rMinNm: number; shootCue: boolean; inNoEscape: boolean; breakX: boolean } | null;
  rwr: readonly { bearingDeg: number; level: 'SEARCH' | 'LOCK' | 'LAUNCH' }[];
  incoming: readonly { engagementId: string; bearingDeg: number; ttiSec: number }[];
  engagements: readonly { engagementId: string; ttiSec: number; targetTrackId: string; progress: number; active: boolean; ttaSec: number }[];
  ownship: {
    headingDeg: number;
    speedKn: number;
    defending: boolean;
    weaponSelectedId: string | null;
    weaponLabel: string | null;
    alive: boolean;
  };
  objectives: readonly { id: string; label: string; passed: boolean }[];
}
