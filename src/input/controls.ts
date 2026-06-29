/** Translate keyboard events into sim commands + app actions. Browser-facing. */
import { TIME_SCALES } from '../app/loop';
import { stepRange, stepAzWidth, cycleBars } from '../sim/radar/radar';
import type { Command, ViewModel, RangeScaleNm, AzHalfWidthDeg, BarCount } from '../sim/types';
import { flashMfd, type MfdAction } from '../render/mfd';

export interface ControlCallbacks {
  emit: (cmd: Command) => void;
  togglePause: () => void;
  setTimeScale: (scale: number) => void;
  getRadar: () => ViewModel['radar'];
  /** The scope canvas, used as the target for TDC mouse slewing. */
  canvas: HTMLCanvasElement;
  /** Map a mouse event to radar (range, azimuth), or null when outside the scope. */
  screenToRadar: (clientX: number, clientY: number) => { rangeNm: number; azimuthDeg: number } | null;
  /** Map a mouse event to an MFD bezel pushbutton action, or null. */
  screenToMfd: (clientX: number, clientY: number) => MfdAction | null;
  /** Cycle the selected weapon in the loadout. */
  cycleWeapon: () => void;
  /** Whether input is currently live (only during a running scenario). */
  isActive: () => boolean;
  /** Toggle the on-scope controls/symbology legend. */
  toggleLegend: () => void;
  /** Toggle colorblind-safe symbology (allegiance letters). */
  toggleColorblind: () => void;
  /** Toggle audio cues. */
  toggleAudio: () => void;
}

const ELEV_STEP = 1; // deg per keypress
const RANGE_SLEW = 1; // nm per keypress
const AZ_SLEW = 2; // deg per keypress

export function attachControls(cb: ControlCallbacks): () => void {
  const onKey = (e: KeyboardEvent): void => {
    if (!cb.isActive()) return;
    const radar = cb.getRadar();
    switch (e.key) {
      case '[':
        cb.emit({ kind: 'SET_RANGE', rangeNm: stepRange(radar.rangeScaleNm as RangeScaleNm, -1) });
        break;
      case ']':
        cb.emit({ kind: 'SET_RANGE', rangeNm: stepRange(radar.rangeScaleNm as RangeScaleNm, 1) });
        break;
      case ',':
        cb.emit({
          kind: 'SET_AZ_WIDTH',
          halfWidthDeg: stepAzWidth(radar.azHalfWidthDeg as AzHalfWidthDeg, -1),
        });
        break;
      case '.':
        cb.emit({
          kind: 'SET_AZ_WIDTH',
          halfWidthDeg: stepAzWidth(radar.azHalfWidthDeg as AzHalfWidthDeg, 1),
        });
        break;
      case 'b':
      case 'B':
        cb.emit({ kind: 'SET_BARS', bars: cycleBars(radar.bars as BarCount) });
        break;
      case 'PageUp':
        e.preventDefault();
        cb.emit({ kind: 'SET_ANTENNA_ELEV', deg: radar.antennaElevDeg + ELEV_STEP });
        break;
      case 'PageDown':
        e.preventDefault();
        cb.emit({ kind: 'SET_ANTENNA_ELEV', deg: radar.antennaElevDeg - ELEV_STEP });
        break;
      case 'ArrowUp':
        e.preventDefault();
        cb.emit({ kind: 'SLEW_CURSOR', dRangeNm: RANGE_SLEW, dAzDeg: 0 });
        break;
      case 'ArrowDown':
        e.preventDefault();
        cb.emit({ kind: 'SLEW_CURSOR', dRangeNm: -RANGE_SLEW, dAzDeg: 0 });
        break;
      case 'ArrowLeft':
        e.preventDefault();
        cb.emit({ kind: 'SLEW_CURSOR', dRangeNm: 0, dAzDeg: -AZ_SLEW });
        break;
      case 'ArrowRight':
        e.preventDefault();
        cb.emit({ kind: 'SLEW_CURSOR', dRangeNm: 0, dAzDeg: AZ_SLEW });
        break;
      case ' ':
        e.preventDefault();
        cb.emit({ kind: 'COMMIT_WEAPON' });
        break;
      case 'p':
      case 'P':
        cb.togglePause();
        break;
      case 'w':
      case 'W':
        cb.cycleWeapon();
        break;
      case 'n':
      case 'N':
        cb.emit({ kind: 'SET_MANEUVER', maneuver: 'NOTCH' });
        break;
      case 'x':
      case 'X':
        cb.emit({ kind: 'SET_MANEUVER', maneuver: 'EXTEND' });
        break;
      case 'c':
      case 'C':
        cb.emit({ kind: 'SET_MANEUVER', maneuver: 'CRANK_L' });
        break;
      case 'h':
      case 'H':
        cb.emit({ kind: 'SET_MANEUVER', maneuver: 'HOT' });
        break;
      case 'l':
      case 'L':
        cb.toggleLegend();
        break;
      case 'k':
      case 'K':
        cb.toggleColorblind();
        break;
      case 'm':
      case 'M':
        cb.toggleAudio();
        break;
      case '1':
      case '2':
      case '3':
      case '4': {
        const idx = Number(e.key) - 1;
        cb.setTimeScale(TIME_SCALES[idx]);
        break;
      }
      case 'Enter':
        cb.emit({ kind: 'DESIGNATE' });
        break;
      case 'Backspace':
        e.preventDefault();
        cb.emit({ kind: 'UNDESIGNATE' });
        break;
      case 'Tab':
        e.preventDefault();
        cb.emit({ kind: 'STEP_LS' });
        break;
      case 'd':
      case 'D':
        cb.emit({ kind: 'SET_DT2' });
        break;
      case 'g':
      case 'G':
        cb.emit({ kind: 'TOGGLE_SCAN_CENTER' });
        break;
      case 'j':
      case 'J':
        cb.emit({ kind: 'TOGGLE_HITS' });
        break;
      case 'i':
      case 'I':
        cb.emit({ kind: 'INTERROGATE_IFF' });
        break;
      case 'r':
      case 'R':
        cb.emit({ kind: 'SET_MODE', mode: 'RWS' });
        break;
      case 't':
      case 'T':
        cb.emit({ kind: 'SET_MODE', mode: 'TWS' });
        break;
      case 'a':
      case 'A':
        cb.emit({ kind: 'SET_MODE', mode: 'ACM_BORE' });
        break;
      default:
        break;
    }
  };

  const onMouseMove = (e: MouseEvent): void => {
    if (!cb.isActive()) return;
    const pos = cb.screenToRadar(e.clientX, e.clientY);
    if (pos) cb.emit({ kind: 'SET_CURSOR', rangeNm: pos.rangeNm, azimuthDeg: pos.azimuthDeg });
  };

  // Left click: an MFD bezel button if one was hit, otherwise slew + designate.
  const onClick = (e: MouseEvent): void => {
    if (!cb.isActive()) return;
    const action = cb.screenToMfd(e.clientX, e.clientY);
    if (action) {
      pressMfd(action);
      return;
    }
    const pos = cb.screenToRadar(e.clientX, e.clientY);
    if (!pos) return;
    cb.emit({ kind: 'SET_CURSOR', rangeNm: pos.rangeNm, azimuthDeg: pos.azimuthDeg });
    cb.emit({ kind: 'DESIGNATE' });
  };

  const pressMfd = (a: MfdAction): void => {
    flashMfd(a);
    const radar = cb.getRadar();
    switch (a) {
      case 'RWS': cb.emit({ kind: 'SET_MODE', mode: 'RWS' }); break;
      case 'TWS': cb.emit({ kind: 'SET_MODE', mode: 'TWS' }); break;
      case 'BARS': cb.emit({ kind: 'SET_BARS', bars: cycleBars(radar.bars as BarCount) }); break;
      case 'RNG_DN': cb.emit({ kind: 'SET_RANGE', rangeNm: stepRange(radar.rangeScaleNm as RangeScaleNm, -1) }); break;
      case 'RNG_UP': cb.emit({ kind: 'SET_RANGE', rangeNm: stepRange(radar.rangeScaleNm as RangeScaleNm, 1) }); break;
      case 'AZ_DN': cb.emit({ kind: 'SET_AZ_WIDTH', halfWidthDeg: stepAzWidth(radar.azHalfWidthDeg as AzHalfWidthDeg, -1) }); break;
      case 'AZ_UP': cb.emit({ kind: 'SET_AZ_WIDTH', halfWidthDeg: stepAzWidth(radar.azHalfWidthDeg as AzHalfWidthDeg, 1) }); break;
      case 'AUTO': cb.emit({ kind: 'TOGGLE_SCAN_CENTER' }); break;
      case 'HITS': cb.emit({ kind: 'TOGGLE_HITS' }); break;
      case 'DT2': cb.emit({ kind: 'SET_DT2' }); break;
      case 'ID': cb.emit({ kind: 'INTERROGATE_IFF' }); break;
      case 'WPN': cb.cycleWeapon(); break;
      case 'FIRE': cb.emit({ kind: 'COMMIT_WEAPON' }); break;
    }
  };
  const onContextMenu = (e: MouseEvent): void => {
    if (!cb.isActive()) return;
    e.preventDefault();
    cb.emit({ kind: 'UNDESIGNATE' });
  };

  window.addEventListener('keydown', onKey);
  cb.canvas.addEventListener('mousemove', onMouseMove);
  cb.canvas.addEventListener('click', onClick);
  cb.canvas.addEventListener('contextmenu', onContextMenu);
  return () => {
    window.removeEventListener('keydown', onKey);
    cb.canvas.removeEventListener('mousemove', onMouseMove);
    cb.canvas.removeEventListener('click', onClick);
    cb.canvas.removeEventListener('contextmenu', onContextMenu);
  };
}
