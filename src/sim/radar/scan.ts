/** Scan-volume geometry + antenna sweep model. Pure, DOM-free. */
import { BAR_DEG, SWEEP_RATE_DPS } from './modes';
import type { BarCount, AzHalfWidthDeg } from '../types';

export interface ScanState {
  azDeg: number; // current antenna azimuth (relative to ownship boresight)
  dir: 1 | -1;
  barIndex: number; // which elevation bar is being swept
}

export interface ScanConfig {
  azHalfWidthDeg: AzHalfWidthDeg;
  bars: BarCount;
}

export const initialScan = (cfg: ScanConfig): ScanState => ({
  azDeg: -cfg.azHalfWidthDeg,
  dir: 1,
  barIndex: 0,
});

/** Elevation offset (deg) of a given bar from the antenna boresight, so bars tile contiguously. */
export const barElevationOffset = (barIndex: number, bars: number): number =>
  (barIndex - (bars - 1) / 2) * BAR_DEG;

/** Time (sec) to complete one full frame (all bars, both azimuth limits). */
export const frameTimeSec = (cfg: ScanConfig): number =>
  (cfg.bars * (2 * cfg.azHalfWidthDeg)) / SWEEP_RATE_DPS;

/**
 * Clamp scan width/bars so a full frame completes within maxFrameSec, mirroring how
 * TWS auto-limits volume for weapon-quality update rates. Reduces bars first, then az
 * width, keeping the largest combo that still refreshes in time. Never goes below 1×10°.
 */
export function clampFrame(
  cfg: ScanConfig,
  maxFrameSec: number,
  barCounts: readonly BarCount[],
  azWidths: readonly AzHalfWidthDeg[],
): ScanConfig {
  let bars = cfg.bars;
  let az = cfg.azHalfWidthDeg;
  while (frameTimeSec({ bars, azHalfWidthDeg: az }) > maxFrameSec) {
    const bi = barCounts.indexOf(bars);
    if (bi > 0) {
      bars = barCounts[bi - 1];
      continue;
    }
    const ai = azWidths.indexOf(az);
    if (ai > 0) {
      az = azWidths[ai - 1];
      continue;
    }
    break;
  }
  return { bars, azHalfWidthDeg: az };
}

export interface SweepResult {
  from: number; // azimuth at tick start
  to: number; // azimuth at tick end
  bar: number; // the bar that was active during [from, to]
}

/**
 * Advance the antenna by dtSec. Mutates `scan`. Returns the azimuth interval swept
 * this tick and the bar that was active for it (used for painting/crossing checks).
 */
export function advanceScan(scan: ScanState, cfg: ScanConfig, dtSec: number): SweepResult {
  const paintBar = scan.barIndex;
  const from = scan.azDeg;
  const lo = -cfg.azHalfWidthDeg;
  const hi = cfg.azHalfWidthDeg;
  let to = scan.azDeg + scan.dir * SWEEP_RATE_DPS * dtSec;

  if (to >= hi) {
    to = hi;
    scan.azDeg = hi;
    scan.dir = -1;
    scan.barIndex = (scan.barIndex + 1) % cfg.bars;
  } else if (to <= lo) {
    to = lo;
    scan.azDeg = lo;
    scan.dir = 1;
    scan.barIndex = (scan.barIndex + 1) % cfg.bars;
  } else {
    scan.azDeg = to;
  }
  return { from, to, bar: paintBar };
}

/** Is relative azimuth within the scan width? */
export const inAzCoverage = (relAzDeg: number, azHalfWidthDeg: number): boolean =>
  Math.abs(relAzDeg) <= azHalfWidthDeg;

/** Did the swept interval [from, to] cross the given azimuth? */
export const azCrossed = (relAzDeg: number, from: number, to: number): boolean => {
  const lo = Math.min(from, to);
  const hi = Math.max(from, to);
  return relAzDeg >= lo && relAzDeg <= hi;
};

/** Is the contact elevation within the active bar's beam, given antenna tilt? */
export const inBarElevation = (
  contactElevDeg: number,
  antennaElevDeg: number,
  bar: number,
  bars: number,
): boolean => {
  const beamCenter = antennaElevDeg + barElevationOffset(bar, bars);
  return Math.abs(contactElevDeg - beamCenter) <= BAR_DEG / 2;
};
