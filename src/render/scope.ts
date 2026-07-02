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
  drawFlyout,
  drawBreakX,
  label,
} from './symbology';
import { drawRwr } from './rwr';
import { drawLegend } from './legend';
import { drawCrt } from './crt';
import { drawMfd, mfdButtonAt } from './mfd';
import type { ViewModel } from '../sim/types';

type Ctx = CanvasRenderingContext2D;

/** B-scope geometry: x = azimuth (linear), y = range. Heading-up, ownship at bottom. */
export interface ScopeGeo {
  canvasW: number;
  canvasH: number;
  // Outer display screen (green phosphor area; labels live around its inner edges).
  left: number;
  top: number;
  right: number;
  bottom: number;
  width: number;
  height: number;
  cx: number;
  // Inner scan area (bracketed rectangle the radar picture is drawn into).
  iLeft: number;
  iTop: number;
  iRight: number;
  iBottom: number;
  iWidth: number;
  iHeight: number;
  icx: number;
  /** Fixed display half-width: the B-scope always spans ±70° (140° total). */
  azHalf: number;
  /** Current antenna scan coverage half-width (≤ azHalf); only the sweep narrows. */
  scanAzHalf: number;
  rangeScale: number;
  x(relAzDeg: number): number;
  y(rangeNm: number): number;
  invX(px: number): number;
  invY(py: number): number;
}

/** The B-scope picture is a fixed 140°-wide window; azimuth changes only shrink the sweep. */
const DISPLAY_AZ_HALF = 70;

export function makeGeo(canvas: HTMLCanvasElement, vm: ViewModel): ScopeGeo {
  const left = 120;
  const top = 104;
  const right = canvas.width - 120;
  const bottom = canvas.height - 150;
  const width = right - left;
  const height = bottom - top;
  const cx = (left + right) / 2;
  // Inset the scan area so button/scale labels sit in the margin, outside it.
  const mL = 62;
  const mR = 62;
  const mT = 58;
  const mB = 40;
  const iLeft = left + mL;
  const iTop = top + mT;
  const iRight = right - mR;
  const iBottom = bottom - mB;
  const iWidth = iRight - iLeft;
  const iHeight = iBottom - iTop;
  const icx = (iLeft + iRight) / 2;
  const azHalf = DISPLAY_AZ_HALF;
  const scanAzHalf = vm.radar.scanAzHalfWidthDeg;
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
    iLeft,
    iTop,
    iRight,
    iBottom,
    iWidth,
    iHeight,
    icx,
    azHalf,
    scanAzHalf,
    rangeScale,
    x: (relAz: number) => iLeft + ((relAz + azHalf) / (2 * azHalf)) * iWidth,
    y: (r: number) => iBottom - (r / rangeScale) * iHeight,
    invX: (px: number) => ((px - iLeft) / iWidth) * (2 * azHalf) - azHalf,
    invY: (py: number) => ((iBottom - py) / iHeight) * rangeScale,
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
  if (px < geo.iLeft || px > geo.iRight || py < geo.iTop || py > geo.iBottom) return null;
  return { rangeNm: geo.invY(py), azimuthDeg: geo.invX(px) };
}

/** Hit-test an MFD bezel pushbutton from a mouse event; returns its action or null. */
export function screenToMfd(
  canvas: HTMLCanvasElement,
  vm: ViewModel,
  clientX: number,
  clientY: number,
): number | null {
  const rect = canvas.getBoundingClientRect();
  if (rect.width === 0 || rect.height === 0) return null;
  const px = ((clientX - rect.left) * canvas.width) / rect.width;
  const py = ((clientY - rect.top) * canvas.height) / rect.height;
  return mfdButtonAt(makeGeo(canvas, vm), px, py);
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

  // Clip contacts/cursor to the inner scan area.
  ctx.save();
  ctx.beginPath();
  ctx.rect(geo.iLeft, geo.iTop, geo.iWidth, geo.iHeight);
  ctx.clip();

  // Azimuth scan-coverage limits: faint vertical edges of the currently swept area
  // within the fixed-scale picture (narrowing azimuth shrinks the sweep, not the zoom).
  ctx.save();
  ctx.globalAlpha = 0.4;
  ctx.strokeStyle = theme.greenDim;
  ctx.setLineDash([3, 5]);
  for (const edge of [-vm.radar.scanAzHalfWidthDeg, vm.radar.scanAzHalfWidthDeg]) {
    const ex = geo.x(edge + vm.radar.scanCenterAzDeg);
    ctx.beginPath();
    ctx.moveTo(ex, geo.iTop);
    ctx.lineTo(ex, geo.iBottom);
    ctx.stroke();
  }
  ctx.setLineDash([]);
  ctx.restore();

  // Scan line.
  drawScanLine(ctx, geo.x(vm.radar.scanAzimuthDeg), geo.iTop, geo.iBottom, theme);

  // Search returns (RWS).
  ctx.save();
  ctx.shadowColor = theme.green;
  ctx.shadowBlur = theme.glow;
  for (const r of vm.rawReturns) {
    drawBrick(ctx, geo.x(r.azimuthDeg), geo.y(r.rangeNm), r.freshness, theme);
  }
  ctx.restore();

  // Track files (TWS/STT). A track is "hovered" when the TDC cursor sits over it.
  const curX = geo.x(vm.radar.cursor.azimuthDeg);
  const curY = geo.y(vm.radar.cursor.rangeNm);
  for (const t of vm.tracks) {
    const tx = geo.x(t.azimuthDeg);
    const ty = geo.y(t.rangeNm);
    const relH = (((t.headingDeg - vm.ownship.headingDeg) % 360) + 360) % 360;
    const hovered = Math.hypot(tx - curX, ty - curY) < 18;
    drawTrack(ctx, tx, ty, t, relH, theme, status.colorblind, hovered);
  }

  // Launch & Steering target: DLZ staple, IN RNG / SHOOT cue, break-X, missile TTA.
  const ls = vm.tracks.find((t) => t.designation === 'L_AND_S');
  if (ls && vm.wez) {
    const lx = geo.x(ls.azimuthDeg);
    const ly = geo.y(ls.rangeNm);
    drawDlz(
      ctx,
      lx - 18,
      geo.y(vm.wez.rAeroNm),
      geo.y(vm.wez.rMaxNm),
      geo.y(vm.wez.rNeNm),
      geo.y(vm.wez.rMinNm),
      ly,
      theme,
    );
    if (vm.wez.breakX) drawBreakX(ctx, lx, ly, theme);
    if (vm.wez.inNoEscape) label(ctx, 'SHOOT', lx + 12, ly - 10, theme.greenBright, theme, 'left');
    else if (vm.wez.shootCue)
      label(ctx, 'IN RNG', lx + 12, ly - 10, theme.amberBright, theme, 'left', theme.fontSmall);
    const eng = vm.engagements.find((e) => e.targetTrackId === ls.trackId);
    if (eng)
      label(
        ctx,
        eng.active ? 'PITBULL' : `TTA ${Math.ceil(eng.ttaSec)}`,
        lx + 12,
        ly + 14,
        theme.amberBright,
        theme,
        'left',
        theme.fontSmall,
      );
  }

  // Secondary designated target (DT2): its own DLZ staple.
  const dt2 = vm.tracks.find((t) => t.designation === 'DT');
  if (dt2 && vm.dt2Wez) {
    const dx = geo.x(dt2.azimuthDeg);
    const dy = geo.y(dt2.rangeNm);
    drawDlz(
      ctx,
      dx - 18,
      geo.y(vm.dt2Wez.rAeroNm),
      geo.y(vm.dt2Wez.rMaxNm),
      geo.y(vm.dt2Wez.rNeNm),
      geo.y(vm.dt2Wez.rMinNm),
      dy,
      theme,
    );
  }

  // Missile fly-out cues: a triangle climbing from ownship toward each engaged target.
  for (const eng of vm.engagements) {
    const tgt = vm.tracks.find((t) => t.trackId === eng.targetTrackId);
    if (!tgt) continue;
    const ty = geo.y(tgt.rangeNm);
    const fx = geo.x(tgt.azimuthDeg) - 18;
    const fy = geo.iBottom + (ty - geo.iBottom) * Math.min(1, Math.max(0, eng.progress));
    drawFlyout(ctx, fx, fy, theme);
  }

  // Acquisition cursor + readout.
  const cx = geo.x(vm.radar.cursor.azimuthDeg);
  const cy = geo.y(vm.radar.cursor.rangeNm);
  drawCursor(ctx, cx, cy, theme);
  if (vm.radar.cursor.readout) drawReadout(ctx, cx, cy, vm.radar.cursor.readout, theme);
  // Antenna altitude-scan coverage (high/low, thousands ft) flanking the cursor — shown in
  // the search/track formats (RWS/TWS/STT), where aiming the elevation scan matters.
  if (vm.radar.mode === 'RWS' || vm.radar.mode === 'TWS' || vm.radar.mode === 'STT') {
    label(ctx, String(vm.radar.cursor.altHiK), cx, cy - 14, theme.textDim, theme, 'center', theme.fontSmall);
    label(ctx, String(vm.radar.cursor.altLoK), cx, cy + 22, theme.textDim, theme, 'center', theme.fontSmall);
  }

  ctx.restore(); // unclip

  // Antenna elevation caret at the top center of the scan area.
  drawElevCaret(ctx, geo.icx, geo.iTop - 2, vm.radar.antennaElevDeg.toFixed(0), theme);

  // Ownship.
  drawOwnship(ctx, geo.icx, geo.iBottom + 2, theme);

  // Radar-warning + incoming-missile cues.
  drawRwr(ctx, geo, vm);

  // HUD.
  drawHud(ctx, geo, vm, status);

  // Tutorial hint.
  if (status.hint) {
    label(ctx, status.hint, geo.icx, geo.iTop + 22, theme.amberBright, theme, 'center');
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
  const man = vm.ownship.defending ? '  [DEFEND]' : '';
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

  // Search-mode status line (mode-specific), centered under the scope.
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
  } else if (vm.radar.mode === 'RWS') {
    const hits = vm.radar.showBricks ? 'HITS' : 'hits';
    const azTotal = Math.round(vm.radar.azHalfWidthDeg * 2);
    const prf = vm.radar.prf === 'HIGH' ? 'H' : vm.radar.prf === 'MED' ? 'M' : 'IM';
    const amb = vm.radar.prf === 'HIGH' ? '  AMB' : '';
    const sp = vm.radar.spotlight ? '  SP' : '';
    const ltws = vm.radar.ltws ? '  LTWS' : '';
    label(
      ctx,
      `RWS  ${azTotal}°/${vm.radar.bars}B  ${prf}${amb}${sp}${ltws}  ${hits}`,
      geo.cx,
      baseY,
      theme.amberBright,
      theme,
      'center',
      theme.fontSmall,
    );
  }
}
