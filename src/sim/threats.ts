/** Hostile threat + radar-warning (RWR) model. Pure, DOM-free. */

/** Range (nm) at which a hostile will employ a BVR weapon against ownship. */
export const THREAT_LAUNCH_RANGE_NM = 22;
/** Range (nm) at which a hostile shows on the RWR at all. */
export const RWR_SEARCH_RANGE_NM = 42;
/** Range (nm) at which a hostile is considered to have a lock. */
export const RWR_LOCK_RANGE_NM = 28;

export type ThreatLevel = 'SEARCH' | 'LOCK' | 'LAUNCH';

export function threatLevel(rangeNm: number, hasIncoming: boolean): ThreatLevel {
  if (hasIncoming) return 'LAUNCH';
  if (rangeNm <= RWR_LOCK_RANGE_NM) return 'LOCK';
  return 'SEARCH';
}

export const isWithinRwr = (rangeNm: number): boolean => rangeNm <= RWR_SEARCH_RANGE_NM;

export const willLaunch = (rangeNm: number): boolean => rangeNm <= THREAT_LAUNCH_RANGE_NM;
