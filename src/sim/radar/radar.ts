/** Radar state and operator-command handling. Pure, DOM-free. */
import { clamp } from '../units';
import { RANGE_SCALES, AZ_HALF_WIDTHS, BAR_COUNTS, ANTENNA_AZ_GIMBAL, ANTENNA_EL_GIMBAL } from './modes';
import { clampFrame } from './scan';
import { TWS_MAX_FRAME_SEC } from './tracks';
import type {
  RadarMode,
  RangeScaleNm,
  AzHalfWidthDeg,
  BarCount,
  Command,
  PrfMode,
} from '../types';

export interface RadarState {
  mode: RadarMode;
  rangeScaleNm: RangeScaleNm;
  azHalfWidthDeg: AzHalfWidthDeg;
  bars: BarCount;
  antennaElevDeg: number;
  cursor: { rangeNm: number; azimuthDeg: number };
  lsTrackId: string | null;
  lockedTrackId: string | null;
  dt2TrackId: string | null;
  scanCenterAzDeg: number;
  scanCentering: 'MAN' | 'AUTO';
  showBricks: boolean;
  prf: PrfMode;
  /** Search mode to restore when an STT lock breaks (set when STT is entered). */
  sttReturnMode: 'RWS' | 'TWS';
  /** Latent Track-While-Scan: maintain SA trackfiles while searching in RWS. */
  ltws: boolean;
  /** Spotlight (SP): narrow, fast scan locked to the TDC cursor for a rapid local refresh. */
  spotlight: boolean;
}

export function initialRadar(): RadarState {
  return {
    mode: 'RWS',
    rangeScaleNm: 40,
    azHalfWidthDeg: 70,
    bars: 4,
    antennaElevDeg: 0,
    cursor: { rangeNm: 20, azimuthDeg: 0 },
    lsTrackId: null,
    lockedTrackId: null,
    dt2TrackId: null,
    scanCenterAzDeg: 0,
    scanCentering: 'MAN',
    showBricks: true,
    prf: 'INTL',
    sttReturnMode: 'RWS',
    ltws: false,
    spotlight: false,
  };
}

const stepEnum = <T>(values: readonly T[], current: T, dir: 1 | -1): T => {
  const i = values.indexOf(current);
  const next = clamp(i + dir, 0, values.length - 1);
  return values[next];
};

function clampCursor(radar: RadarState): void {
  radar.cursor.rangeNm = clamp(radar.cursor.rangeNm, 0, radar.rangeScaleNm);
  radar.cursor.azimuthDeg = clamp(radar.cursor.azimuthDeg, -ANTENNA_AZ_GIMBAL, ANTENNA_AZ_GIMBAL);
}

/** Reduce bars/az width so a TWS frame stays within the 3s update budget. */
function enforceTwsFrame(radar: RadarState): void {
  if (radar.mode !== 'TWS') return;
  const c = clampFrame(
    { bars: radar.bars, azHalfWidthDeg: radar.azHalfWidthDeg },
    TWS_MAX_FRAME_SEC,
    BAR_COUNTS,
    AZ_HALF_WIDTHS,
  );
  radar.bars = c.bars;
  radar.azHalfWidthDeg = c.azHalfWidthDeg;
}

/** Apply a radar-related command; returns a warning string if rejected, else null. */
export function applyRadarCommand(radar: RadarState, cmd: Command): string | null {
  switch (cmd.kind) {
    case 'SET_MODE':
      radar.mode = cmd.mode;
      enforceTwsFrame(radar);
      return null;
    case 'SET_RANGE':
      radar.rangeScaleNm = cmd.rangeNm;
      clampCursor(radar);
      return null;
    case 'SET_AZ_WIDTH':
      radar.azHalfWidthDeg = cmd.halfWidthDeg;
      enforceTwsFrame(radar);
      clampCursor(radar);
      return null;
    case 'SET_BARS':
      radar.bars = cmd.bars;
      enforceTwsFrame(radar);
      return null;
    case 'SET_ANTENNA_ELEV':
      radar.antennaElevDeg = clamp(cmd.deg, -ANTENNA_EL_GIMBAL, ANTENNA_EL_GIMBAL);
      return null;
    case 'SLEW_CURSOR':
      radar.cursor.rangeNm += cmd.dRangeNm;
      radar.cursor.azimuthDeg += cmd.dAzDeg;
      clampCursor(radar);
      return null;
    case 'SET_CURSOR':
      radar.cursor.rangeNm = cmd.rangeNm;
      radar.cursor.azimuthDeg = cmd.azimuthDeg;
      clampCursor(radar);
      return null;
    default:
      return `Command ${cmd.kind} not handled by radar`;
  }
}

/** Step the range scale up (dir=1) or down (dir=-1). */
export const stepRange = (current: RangeScaleNm, dir: 1 | -1): RangeScaleNm =>
  stepEnum(RANGE_SCALES, current, dir);
export const stepAzWidth = (current: AzHalfWidthDeg, dir: 1 | -1): AzHalfWidthDeg =>
  stepEnum(AZ_HALF_WIDTHS, current, dir);
export const cycleBars = (current: BarCount): BarCount => {
  const i = BAR_COUNTS.indexOf(current);
  return BAR_COUNTS[(i + 1) % BAR_COUNTS.length];
};
/** Cycle the azimuth scan width (wraps): 20°→40°→60°→80°→140° total. */
export const cycleAzWidth = (current: AzHalfWidthDeg): AzHalfWidthDeg => {
  const i = AZ_HALF_WIDTHS.indexOf(current);
  return AZ_HALF_WIDTHS[(i + 1) % AZ_HALF_WIDTHS.length];
};
