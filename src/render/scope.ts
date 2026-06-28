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
  label,
} from './symbology';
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
}

export function makeGeo(canvas: HTMLCanvasElement, vm: ViewModel): ScopeGeo {
  const left = 116;
  const top = 86;
  const right = canvas.width - 124;
  const bottom = canvas.height - 100;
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
  };
}

export interface ScopeStatus {
  paused: boolean;
  timeScale: number;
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

  // Clip contacts/cursor to the scope box.
  ctx.save();
  ctx.beginPath();
  ctx.rect(geo.left, geo.top, geo.width, geo.height);
  ctx.clip();

  // Scan line.
  drawScanLine(ctx, geo.x(vm.radar.scanAzimuthDeg), geo.top, geo.bottom, theme);

  // Search returns.
  ctx.save();
  ctx.shadowColor = theme.green;
  ctx.shadowBlur = theme.glow;
  for (const r of vm.rawReturns) {
    drawBrick(ctx, geo.x(r.azimuthDeg), geo.y(r.rangeNm), r.ageFrames, theme);
  }
  ctx.restore();

  // Acquisition cursor + readout.
  const cx = geo.x(vm.radar.cursor.azimuthDeg);
  const cy = geo.y(vm.radar.cursor.rangeNm);
  drawCursor(ctx, cx, cy, theme);
  if (vm.radar.cursor.readout) drawReadout(ctx, cx, cy, vm.radar.cursor.readout, theme);

  ctx.restore(); // unclip

  // Antenna elevation caret at the top center.
  drawElevCaret(ctx, geo.cx, geo.top - 2, vm.radar.antennaElevDeg.toFixed(0), theme);

  // Ownship.
  drawOwnship(ctx, geo.cx, geo.bottom + 2, theme);

  // HUD.
  drawHud(ctx, geo, vm, status);
}

function drawHud(ctx: Ctx, geo: ScopeGeo, vm: ViewModel, status: ScopeStatus): void {
  const baseY = geo.bottom + 40;
  const hdg = Math.round(((vm.ownship.headingDeg % 360) + 360) % 360)
    .toString()
    .padStart(3, '0');
  label(
    ctx,
    `HDG ${hdg}  M${(vm.ownship.speedKn / 660).toFixed(1)}  T+${vm.time.toFixed(0)}s`,
    geo.left,
    baseY,
    theme.green,
    theme,
    'left',
    theme.fontSmall,
  );

  const timeLabel = status.paused ? 'PAUSED' : `x${status.timeScale}`;
  label(ctx, timeLabel, geo.right, baseY, status.paused ? theme.amberBright : theme.green, theme, 'right', theme.fontSmall);

  label(
    ctx,
    '[ ] range   , . az   B bars   PgUp/PgDn tilt   arrows TDC   Space pause   1-4 time',
    geo.cx,
    geo.canvasH - 16,
    theme.textDim,
    theme,
    'center',
    theme.fontSmall,
  );
}
