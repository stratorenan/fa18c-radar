/** Unit constants and conversions. nm / ft / knots / degrees. Pure, DOM-free. */

export const FT_PER_NM = 6076.12;
export const SEC_PER_HOUR = 3600;

export const toRad = (deg: number): number => (deg * Math.PI) / 180;
export const toDeg = (rad: number): number => (rad * 180) / Math.PI;

export const ftToNm = (ft: number): number => ft / FT_PER_NM;
export const nmToFt = (nm: number): number => nm * FT_PER_NM;

/** Knots are nm/hour; convert to nm/second for per-tick integration. */
export const knotsToNmPerSec = (kn: number): number => kn / SEC_PER_HOUR;

/** Wrap an angle to [0, 360). */
export const wrapDeg = (deg: number): number => ((deg % 360) + 360) % 360;

/** Wrap an angle to (-180, 180]. */
export const wrapDegSigned = (deg: number): number => {
  const d = wrapDeg(deg);
  return d > 180 ? d - 360 : d;
};

export const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));
