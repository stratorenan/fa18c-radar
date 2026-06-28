/** Translate keyboard events into sim commands + app actions. Browser-facing. */
import { TIME_SCALES } from '../app/loop';
import { stepRange, stepAzWidth, cycleBars } from '../sim/radar/radar';
import type { Command, ViewModel, RangeScaleNm, AzHalfWidthDeg, BarCount } from '../sim/types';

export interface ControlCallbacks {
  emit: (cmd: Command) => void;
  togglePause: () => void;
  setTimeScale: (scale: number) => void;
  getRadar: () => ViewModel['radar'];
}

const ELEV_STEP = 1; // deg per keypress
const RANGE_SLEW = 1; // nm per keypress
const AZ_SLEW = 2; // deg per keypress

export function attachControls(cb: ControlCallbacks): () => void {
  const onKey = (e: KeyboardEvent): void => {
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
        cb.togglePause();
        break;
      case '1':
      case '2':
      case '3':
      case '4': {
        const idx = Number(e.key) - 1;
        cb.setTimeScale(TIME_SCALES[idx]);
        break;
      }
      default:
        break;
    }
  };

  window.addEventListener('keydown', onKey);
  return () => window.removeEventListener('keydown', onKey);
}
