/** Radar mode constants and detection-range model. Pure, DOM-free. */
import type { RangeScaleNm, AzHalfWidthDeg, BarCount } from '../types';

export const RANGE_SCALES: readonly RangeScaleNm[] = [5, 10, 20, 40, 80, 160];
// Stored as half-widths; total scan widths are 20°, 40°, 60°, 80°, 140°.
export const AZ_HALF_WIDTHS: readonly AzHalfWidthDeg[] = [10, 20, 30, 40, 70];
export const BAR_COUNTS: readonly BarCount[] = [1, 2, 4, 6];

/** Elevation beam height per bar (deg). */
export const BAR_DEG = 1.4;
/** Antenna azimuth sweep rate (deg/sec). */
export const SWEEP_RATE_DPS = 70;
/** Antenna gimbal limits (deg). */
export const ANTENNA_AZ_GIMBAL = 70;
export const ANTENNA_EL_GIMBAL = 60;

/** How long a search return ("brick") persists before it fades out (sec). */
export const MAX_BRICK_AGE_SEC = 8;
/** Max retained bricks per contact (hit-history column). */
export const MAX_BRICKS_PER_CONTACT = 4;

export type RcsClass = 'SMALL' | 'MEDIUM' | 'LARGE';

/** Reference detection range (nm) by coarse RCS class. Unclassified approximation. */
export function detectionRangeNm(rcs: RcsClass): number {
  switch (rcs) {
    case 'SMALL':
      return 45;
    case 'MEDIUM':
      return 75;
    case 'LARGE':
      return 120;
  }
}
