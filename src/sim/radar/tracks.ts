/** Track files (TWS/STT) and lifecycle helpers. Pure, DOM-free. */
import type { Allegiance, Vec3, PrfMode } from '../types';

export type TrackState = 'TRACKED' | 'COASTING' | 'STT' | 'DROPPED';

export interface TrackFile {
  trackId: string;
  sourceAircraftId: string | null;
  state: TrackState;
  estPos: Vec3;
  estHeadingDeg: number;
  estSpeedKn: number;
  estClosureKn: number;
  idState: Allegiance;
  /** Off-board (datalink/Link-16) identity when MSI datalink is available; else null. */
  dlIdState: Allegiance | null;
  designation: 'NONE' | 'DT' | 'L_AND_S';
  lastUpdateTime: number;
  quality: number;
}

/** Seconds since the last update before a track coasts. */
export const COAST_TIME_SEC = 4;
/** Seconds since the last update before a track drops. */
export const DROP_TIME_SEC = 10;
/** |Vc| (knots) below which a contact is rejected by the Doppler (notch) filter — the
 *  interleaved (INTL) baseline half-width. */
export const NOTCH_CLOSURE_KN = 18;
/** Antenna gimbal limits (deg) for maintaining a lock. */
export const GIMBAL_AZ_DEG = 70;
export const GIMBAL_EL_DEG = 60;
/** Max simultaneous trackfiles maintained in TWS (MSI capacity). */
export const MAX_TRACKFILES = 10;
/** TWS enforces a scan frame no longer than this (sec) for weapon-quality updates. */
export const TWS_MAX_FRAME_SEC = 3;

export const isNotched = (closureKn: number, prf: PrfMode = 'INTL'): boolean =>
  Math.abs(closureKn) < notchClosureKn(prf);

/**
 * Doppler-notch half-width (kn) by PRF. HI-PRF leans hardest on Doppler and so rejects the
 * widest band of low-closure (beaming) contacts; MED-PRF is the most notch-tolerant
 * (all-aspect); INTL is the baseline. Unclassified approximation, tunable.
 */
export function notchClosureKn(prf: PrfMode): number {
  switch (prf) {
    case 'HIGH':
      return 25;
    case 'MED':
      return 10;
    case 'INTL':
      return NOTCH_CLOSURE_KN;
  }
}
export const exceedsAzGimbal = (relAzDeg: number): boolean => Math.abs(relAzDeg) > GIMBAL_AZ_DEG;
export const exceedsElGimbal = (elevDeg: number): boolean => Math.abs(elevDeg) > GIMBAL_EL_DEG;

/** Lifecycle state implied by time since the last update (for non-STT tracks). */
export function ageState(timeSinceUpdateSec: number): 'TRACKED' | 'COASTING' | 'DROPPED' {
  if (timeSinceUpdateSec >= DROP_TIME_SEC) return 'DROPPED';
  if (timeSinceUpdateSec >= COAST_TIME_SEC) return 'COASTING';
  return 'TRACKED';
}

/** Track confidence as it ages without updates (1 fresh → 0 at drop). */
export function qualityForAge(timeSinceUpdateSec: number): number {
  if (timeSinceUpdateSec <= 0) return 1;
  return Math.max(0, 1 - timeSinceUpdateSec / DROP_TIME_SEC);
}
