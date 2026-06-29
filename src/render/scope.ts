/** Radar scope renderer: geometry (B-scope) + per-frame draw orchestration. */
import { theme } from './theme';
import { drawFrame } from './ddi';
import {
  drawBrick,
  drawCursor,
  drawScanLine,
  drawElevCaret,
  drawReadout,
  drawOwnship,
  drawTrack,
  drawDlz,
  drawBreakX,
  label,
} from './symbology';
import { drawRwr } from './rwr';
import { drawLegend } from './legend';
import { drawCrt } from './crt';
import { drawMfd, mfdButtonAt, type MfdAction } from './mfd';
import type { ViewModel } from '../sim/types';

type Ctx = CanvasRenderingContext2D;

/** B-scope geometry: x = azimuth (linear), y = range. Heading-up, ownship at bottom. */
export interface ScopeGeo {
  canvasW: number;
  canvasH: number;
  left: number;
  top: number;
  right: number;
  bottom: number;
  width: number;
  height: number;
  cx: number;
  azHalf: number;
  rangeScale: number;
  x(relAzDeg: number): number;
  y(rangeNm: number): number;
  invX(px: number): number;
  invY(py: number): number;
}

export function makeGeo(canvas: HTMLCanvasElement, vm: ViewModel): ScopeGeo {
  const left = 120;
  const top = 104;
  const right = canvas.width - 120;
  const bottom = canvas.height - 150;
  const width = right - left;
  const height = bottom - top;
  const cx = (left + right) / 2;
  const azHalf = vm.radar.azHalfWidthDeg;
  const rangeScale = vm.radar.rangeScaleNm;
  return {
    canvasW: canvas.width,
    canvasH: canvas.height,
    left,
    top,
    right,
    bottom,
    width,
    height,
    cx,
    azHalf,
    rangeScale,
    x: (relAz: number) => left + ((relAz + azHalf) / (2 * azHalf)) * width,
    y: (r: number) => bottom - (r / rangeScale) * height,
    invX: (px: number) => ((px - left) / width) * (2 * azHalf) - azHalf,
    invY: (py: number) => ((bottom - py) / height) * rangeScale,
  };
}

/**
 * Inverse transform: map a mouse event (client coordinates) to radar (range, azimuth).
 * Accounts for any CSS scaling of the canvas. Returns null when the pointer is outside
 * the scope box, so the cursor is only driven while the mouse is over the radar picture.
 */
export function screenToRadar(
  canvas: HTMLCanvasElement,
  vm: ViewModel,
  clientX: number,
  clientY: number,
): { rangeNm: number; azimuthDeg: number } | null {
  const rect = canvas.getBoundingClientRect();
  if (rect.width === 0 || rect.height === 0) return null;
  const px = ((clientX - rect.left) * canvas.width) / rect.width;
  const py = ((clientY - rect.top) * canvas.height) / rect.height;
  const geo = makeGeo(canvas, vm);
  if (px < geo.left || px > geo.right || py < geo.top || py > geo.bottom) return null;
  return { rangeNm: geo.invY(py), azimuthDeg: geo.invX(px) };
}

/** Hit-test an MFD bezel pushbutton from a mouse event; returns its action or null. */
export function screenToMfd(
  canvas: HTMLCanvasElement,
  vm: ViewModel,
  clientX: number,
  clientY: number,
): MfdAction | null {
  const rect = canvas.getBoundingClientRect();
  if (rect.width === 0 || rect.height === 0) return null;
  const px = ((clientX - rect.left) * canvas.width) / rect.width;
  const py = ((clientY - rect.top) * canvas.height) / rect.height;
  return mfdButtonAt(makeGeo(canvas, vm), vm, px, py);
}

export interface ScopeStatus {
  paused: boolean;
  timeScale: number;
  showLegend: boolean;
  colorblind: boolean;
  hint: string | null;
}

export function renderScope(
  ctx: Ctx,
  canvas: HTMLCanvasElement,
  vm: ViewModel,
  status: ScopeStatus,
): void {
  // Clear.
  ctx.fillStyle = theme.bg;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  const geo = makeGeo(canvas, vm);
  drawFrame(ctx, geo, vm);
  drawMfd(ctx, geo, vm);

  // Clip contacts/cursor to the scope box.
  ctx.save();
  ctx.beginPath();
  ctx.rect(geo.left, geo.top, geo.width, geo.height);
  ctx.clip();

  // Scan line.
  drawScanLine(ctx, geo.x(vm.radar.scanAzimuthDeg), geo.top, geo.bottom, theme);

  // Search returns (RWS).
  ctx.save();
  ctx.shadowColor = theme.green;
  ctx.shadowBlur = theme.glow;
  for (const r of vm.rawReturns) {
    drawBrick(ctx, geo.x(r.azimuthDeg), geo.y(r.rangeNm), r.ageFrames, theme);
  }
  ctx.restore();

  // Track files (TWS/STT).
  for (const t of vm.tracks) {
    const relH = (((t.headingDeg - vm.ownship.headingDeg) % 360) + 360) % 360;
    drawTrack(ctx, geo.x(t.azimuthDeg), geo.y(t.rangeNm), t, relH, theme, status.colorblind);
  }

  // Launch & Steering target: DLZ staple, shoot cue, break-X, time-to-impact.
  const ls = vm.tracks.find((t) => t.designation === 'L_AND_S');
  if (ls && vm.wez) {
    const lx = geo.x(ls.azimuthDeg);
    const ly = geo.y(ls.rangeNm);
    drawDlz(
      ctx,
      lx - 18,
      geo.y(vm.wez.rMaxNm),
      geo.y(vm.wez.rNeNm),
      geo.y(vm.wez.rMinNm),
      ly,
      theme,
    );
    if (vm.wez.breakX) drawBreakX(ctx, lx, ly, theme);
    if (vm.wez.shootCue) label(ctx, 'SHOOT', lx + 12, ly - 10, theme.greenBright, theme, 'left');
    const eng = vm.engagements.find((e) => e.targetTrackId === ls.trackId);
    if (eng) {
      label(
        ctx,
        `TTI ${Math.max(0, eng.ttiSec).toFixed(0)}`,
        lx + 12,
        ly + 14,
        theme.amberBright,
        theme,
        'left',
        theme.fontSmall,
      );
    }
  }

  // Acquisition cursor + readout.
  const cx = geo.x(vm.radar.cursor.azimuthDeg);
  const cy = geo.y(vm.radar.cursor.rangeNm);
  drawCursor(ctx, cx, cy, theme);
  if (vm.radar.cursor.readout) drawReadout(ctx, cx, cy, vm.radar.cursor.readout, theme);
  // Altitude coverage limits (thousands ft) at the cursor, TWS/STT only.
  if (vm.radar.mode === 'TWS' || vm.radar.mode === 'STT') {
    label(ctx, String(vm.radar.cursor.altHiK), cx, cy - 14, theme.textDim, theme, 'center', theme.fontSmall);
    label(ctx, String(vm.radar.cursor.altLoK), cx, cy + 22, theme.textDim, theme, 'center', theme.fontSmall);
  }

  ctx.restore(); // unclip

  // Antenna elevation caret at the top center.
  drawElevCaret(ctx, geo.cx, geo.top - 2, vm.radar.antennaElevDeg.toFixed(0), theme);

  // Ownship.
  drawOwnship(ctx, geo.cx, geo.bottom + 2, theme);

  // Radar-warning + incoming-missile cues.
  drawRwr(ctx, geo, vm);

  // HUD.
  drawHud(ctx, geo, vm, status);

  // Tutorial hint.
  if (status.hint) {
    label(ctx, status.hint, geo.cx, geo.top + 22, theme.amberBright, theme, 'center');
  }

  // Legend overlay.
  if (status.showLegend) drawLegend(ctx, geo);

  // CRT/phosphor post-processing.
  drawCrt(ctx, canvas.width, canvas.height);
}

function drawHud(ctx: Ctx, geo: ScopeGeo, vm: ViewModel, status: ScopeStatus): void {
  const baseY = geo.bottom + 40;
  const hdg = Math.round(((vm.ownship.headingDeg % 360) + 360) % 360)
    .toString()
    .padStart(3, '0');
  const man = vm.ownship.maneuver === 'HOT' ? '' : `  [${vm.ownship.maneuver}]`;
  label(
    ctx,
    `HDG ${hdg}  M${(vm.ownship.speedKn / 660).toFixed(1)}  T+${vm.time.toFixed(0)}s${man}`,
    geo.left,
    baseY,
    man ? theme.amberBright : theme.green,
    theme,
    'left',
    theme.fontSmall,
  );

  const timeLabel = status.paused ? 'PAUSED' : `x${status.timeScale}`;
  label(ctx, timeLabel, geo.right, baseY, status.paused ? theme.amberBright : theme.green, theme, 'right', theme.fontSmall);

  // TWS status: mode, scan-center, frame time, track count, HITS state.
  if (vm.radar.mode === 'TWS') {
    const hits = vm.radar.showBricks ? 'HITS' : 'hits';
    label(
      ctx,
      `TWS  ${vm.radar.scanCentering}  ${vm.radar.frameTimeSec.toFixed(1)}s  ${vm.tracks.length}/10  ${hits}`,
      geo.cx,
      baseY,
      theme.amberBright,
      theme,
      'center',
      theme.fontSmall,
    );
  }

  label(
    ctx,
    '[ ] range  , . az  B bars  PgUp/PgDn tilt  arrows/mouse TDC  P pause  1-4 time',
    geo.cx,
    geo.canvasH - 30,
    theme.textDim,
    theme,
    'center',
    theme.fontSmall,
  );
  label(
    ctx,
    'R/T/A mode  click/Enter desig  Tab L&S  D DT2  G AUTO  J HITS  I id  W weapon  Space FIRE  N notch',
    geo.cx,
    geo.canvasH - 16,
    theme.textDim,
    theme,
    'center',
    theme.fontSmall,
  );
}
