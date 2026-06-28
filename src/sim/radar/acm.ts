/** ACM close-range auto-acquisition cones (boresight / vertical / wide). Pure, DOM-free. */
import type { RadarMode } from '../types';

/** Max range (nm) for ACM auto-acquisition. */
export const ACM_MAX_RANGE_NM = 10;

export interface AcmCone {
  azHalfDeg: number;
  elHalfDeg: number;
}

/** Acquisition cone for an ACM submode, or null if the mode is not ACM. */
export function acmCone(mode: RadarMode): AcmCone | null {
  switch (mode) {
    case 'ACM_BORE':
      return { azHalfDeg: 3, elHalfDeg: 3 }; // tight boresight
    case 'ACM_VERT':
      return { azHalfDeg: 3, elHalfDeg: 30 }; // vertical strip
    case 'ACM_WIDE':
      return { azHalfDeg: 30, elHalfDeg: 15 }; // wide acquisition
    default:
      return null;
  }
}

export const isAcmMode = (mode: RadarMode): boolean => acmCone(mode) !== null;

/** Is a contact inside the ACM acquisition cone for the given submode? */
export function inAcmCone(mode: RadarMode, relAzDeg: number, elevDeg: number): boolean {
  const c = acmCone(mode);
  if (!c) return false;
  return Math.abs(relAzDeg) <= c.azHalfDeg && Math.abs(elevDeg) <= c.elHalfDeg;
}
