/** Engagement (weapon employment) model. Pure, DOM-free. */
import type { Guidance } from '../types';

export type EngagementState =
  | 'LAUNCHED'
  | 'SUPPORTING'
  | 'TERMINAL_HIT'
  | 'TERMINAL_MISS'
  | 'ABORTED';

export interface Engagement {
  id: string;
  attacker: 'OWNSHIP' | 'HOSTILE';
  weaponId: string;
  guidance: Guidance;
  /** Contact aircraft id for ownship shots; 'OWNSHIP' for hostile shots. */
  targetId: string;
  launchTime: number;
  launchRangeNm: number;
  launchInRne: boolean;
  /** Relative bearing of the threat (for hostile shots; RWR/incoming display). */
  bearingDeg: number;
  ttiSec: number;
  state: EngagementState;
  roeViolation: boolean;
}

/** Average missile groundspeed (knots) for the parametric time-of-flight. */
export const MISSILE_SPEED_KN = 2200;

/** Time-to-impact (sec) at/under which an active (AIM-120) missile goes "pitbull" (self-guides). */
export const AMRAAM_ACTIVE_TTI_SEC = 12;

/** Time-to-impact (sec) from launch range and target closure. */
export function timeToImpactSec(rangeNm: number, closureKn: number): number {
  const vCloseNmPerSec = (MISSILE_SPEED_KN + Math.max(closureKn, 0)) / 3600;
  return rangeNm / Math.max(vCloseNmPerSec, 1e-3);
}

/** Probability of kill given launch geometry and whether the target is defending. */
export function killProbability(launchInRne: boolean, targetDefending: boolean): number {
  const base = launchInRne ? 0.9 : 0.55;
  return targetDefending ? base * 0.3 : base;
}
