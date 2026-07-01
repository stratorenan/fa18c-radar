/** Translate keyboard events into sim commands + app actions. Browser-facing. */
import { TIME_SCALES } from '../app/loop';
import { stepRange, stepAzWidth, cycleBars, cycleAzWidth } from '../sim/radar/radar';
import type { Command, ViewModel, RangeScaleNm, AzHalfWidthDeg, BarCount } from '../sim/types';
import { flashMfd, mfdActionFor } from '../render/mfd';

export interface ControlCallbacks {
  emit: (cmd: Command) => void;
  togglePause: () => void;
  setTimeScale: (scale: number) => void;
  getRadar: () => ViewModel['radar'];
  /** The scope canvas, used as the target for TDC mouse slewing. */
  canvas: HTMLCanvasElement;
  /** Map a mouse event to radar (range, azimuth), or null when outside the scope. */
  screenToRadar: (clientX: number, clientY: number) => { rangeNm: number; azimuthDeg: number } | null;
  /** Map a mouse event to an MFD bezel pushbutton number, or null. */
  screenToMfd: (clientX: number, clientY: number) => number | null;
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
      case 'w':
      case 'W':
        cb.emit({ kind: 'SLEW_CURSOR', dRangeNm: RANGE_SLEW, dAzDeg: 0 });
        break;
      case 's':
      case 'S':
        cb.emit({ kind: 'SLEW_CURSOR', dRangeNm: -RANGE_SLEW, dAzDeg: 0 });
        break;
      case 'a':
      case 'A':
        cb.emit({ kind: 'SLEW_CURSOR', dRangeNm: 0, dAzDeg: -AZ_SLEW });
        break;
      case 'd':
      case 'D':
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
      case 'q':
      case 'Q':
        cb.cycleWeapon();
        break;
      case 'x':
      case 'X':
        cb.emit({ kind: 'SET_ANTENNA_ELEV', deg: radar.antennaElevDeg - ELEV_STEP });
        break;
      case 'c':
      case 'C':
        cb.emit({ kind: 'DEPLOY_COUNTERMEASURES' });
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
        cb.emit({ kind: 'SET_MODE', mode: radar.mode === 'TWS' ? 'RWS' : 'TWS' });
        break;
      case 'f':
      case 'F':
        cb.emit({ kind: 'SET_DT2' });
        break;
      case 'z':
      case 'Z':
        cb.emit({ kind: 'SET_ANTENNA_ELEV', deg: radar.antennaElevDeg + ELEV_STEP });
        break;
      case 'g':
      case 'G':
        cb.emit({ kind: 'TOGGLE_SCAN_CENTER' });
        break;
      case 'j':
      case 'J':
        cb.emit({ kind: 'TOGGLE_HITS' });
        break;
      case 'e':
      case 'E':
        cb.emit({ kind: 'INTERROGATE_IFF' });
        break;
      case 'r':
      case 'R':
        cb.emit({ kind: 'LOCK_STT' });
        break;
      case 'v':
      case 'V':
        cb.emit({ kind: 'TOGGLE_SPOTLIGHT' });
        break;
      default:
        break;
    }
  };

  const onMouseMove = (e: MouseEvent): void => {
    if (!cb.isActive()) return;
    const pos = cb.screenToRadar(e.clientX, e.clientY);
    if (pos) {
      // Inside the scope the rendered TDC box is the pointer — hide the OS cursor so the
      // two don't overlap.
      cb.canvas.style.cursor = 'none';
      cb.emit({ kind: 'SET_CURSOR', rangeNm: pos.rangeNm, azimuthDeg: pos.azimuthDeg });
      return;
    }
    // Over the surrounding DDI bezel: a pointer on a pushbutton, else the default arrow.
    cb.canvas.style.cursor = cb.screenToMfd(e.clientX, e.clientY) !== null ? 'pointer' : 'default';
  };

  // Left click: an MFD bezel button if one was hit, otherwise slew + designate.
  const onClick = (e: MouseEvent): void => {
    if (!cb.isActive()) return;
    const buttonNumber = cb.screenToMfd(e.clientX, e.clientY);
    if (buttonNumber !== null) {
      pressMfd(buttonNumber);
      return;
    }
    const pos = cb.screenToRadar(e.clientX, e.clientY);
    if (!pos) return;
    cb.emit({ kind: 'SET_CURSOR', rangeNm: pos.rangeNm, azimuthDeg: pos.azimuthDeg });
    cb.emit({ kind: 'DESIGNATE' });
  };

  // Dispatch the function bound to a bezel button number (see DEFS in mfd.ts).
  const pressMfd = (n: number): void => {
    flashMfd(n);
    const action = mfdActionFor(n);
    if (!action) return;
    const radar = cb.getRadar();
    switch (action) {
      case 'BARS':
        cb.emit({ kind: 'SET_BARS', bars: cycleBars(radar.bars as BarCount) });
        break;
      case 'MODE':
        cb.emit({ kind: 'SET_MODE', mode: radar.mode === 'TWS' ? 'RWS' : 'TWS' });
        break;
      case 'RNG_UP':
        cb.emit({ kind: 'SET_RANGE', rangeNm: stepRange(radar.rangeScaleNm as RangeScaleNm, 1) });
        break;
      case 'RNG_DN':
        cb.emit({ kind: 'SET_RANGE', rangeNm: stepRange(radar.rangeScaleNm as RangeScaleNm, -1) });
        break;
      case 'AZ':
        cb.emit({ kind: 'SET_AZ_WIDTH', halfWidthDeg: cycleAzWidth(radar.azHalfWidthDeg as AzHalfWidthDeg) });
        break;
      case 'PRF':
        cb.emit({ kind: 'TOGGLE_PRF' });
        break;
      case 'LTWS':
        cb.emit({ kind: 'TOGGLE_LTWS' });
        break;
    }
  };
  const onContextMenu = (e: MouseEvent): void => {
    if (!cb.isActive()) return;
    e.preventDefault();
    cb.emit({ kind: 'UNDESIGNATE' });
  };

  // Mouse wheel: scroll up raises antenna elevation, scroll down lowers it.
  // Accumulate deltaY so it takes a deliberate scroll to move one step (wheel
  // events fire rapidly, so a 1:1 mapping is far too sensitive).
  let wheelAccum = 0;
  const WHEEL_THRESHOLD = 120; // one notch on most mice ≈ 100–120 deltaY
  const onWheel = (e: WheelEvent): void => {
    if (!cb.isActive()) return;
    e.preventDefault();
    wheelAccum += e.deltaY;
    if (Math.abs(wheelAccum) < WHEEL_THRESHOLD) return;
    const steps = Math.trunc(wheelAccum / WHEEL_THRESHOLD);
    wheelAccum -= steps * WHEEL_THRESHOLD;
    const radar = cb.getRadar();
    // deltaY > 0 is scroll down → lower elevation.
    cb.emit({ kind: 'SET_ANTENNA_ELEV', deg: radar.antennaElevDeg - steps * ELEV_STEP });
  };

  window.addEventListener('keydown', onKey);
  cb.canvas.addEventListener('mousemove', onMouseMove);
  cb.canvas.addEventListener('click', onClick);
  cb.canvas.addEventListener('contextmenu', onContextMenu);
  cb.canvas.addEventListener('wheel', onWheel, { passive: false });
  return () => {
    window.removeEventListener('keydown', onKey);
    cb.canvas.removeEventListener('mousemove', onMouseMove);
    cb.canvas.removeEventListener('click', onClick);
    cb.canvas.removeEventListener('contextmenu', onContextMenu);
    cb.canvas.removeEventListener('wheel', onWheel);
  };
}
