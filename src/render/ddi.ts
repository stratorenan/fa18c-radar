/** Radar attack-format frame: bezel, border, range/azimuth scales, corner labels. */
import { theme } from './theme';
import { label } from './symbology';
import type { ScopeGeo } from './scope';
import type { ViewModel } from '../sim/types';

type Ctx = CanvasRenderingContext2D;

function roundRect(ctx: Ctx, x: number, y: number, w: number, h: number, r: number): void {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/** Brighter L-shaped brackets at the four corners of the inner scan rectangle. */
function drawCornerBrackets(ctx: Ctx, geo: ScopeGeo): void {
  const s = 22;
  ctx.strokeStyle = theme.frame;
  ctx.lineWidth = theme.lineThick;
  ctx.beginPath();
  // Top-left.
  ctx.moveTo(geo.iLeft, geo.iTop + s); ctx.lineTo(geo.iLeft, geo.iTop); ctx.lineTo(geo.iLeft + s, geo.iTop);
  // Top-right.
  ctx.moveTo(geo.iRight - s, geo.iTop); ctx.lineTo(geo.iRight, geo.iTop); ctx.lineTo(geo.iRight, geo.iTop + s);
  // Bottom-left.
  ctx.moveTo(geo.iLeft, geo.iBottom - s); ctx.lineTo(geo.iLeft, geo.iBottom); ctx.lineTo(geo.iLeft + s, geo.iBottom);
  // Bottom-right.
  ctx.moveTo(geo.iRight - s, geo.iBottom); ctx.lineTo(geo.iRight, geo.iBottom); ctx.lineTo(geo.iRight, geo.iBottom - s);
  ctx.stroke();
}

export function drawFrame(ctx: Ctx, geo: ScopeGeo, vm: ViewModel): void {
  // Bezel.
  ctx.fillStyle = theme.bezel;
  roundRect(ctx, 6, 6, geo.canvasW - 12, geo.canvasH - 12, 22);
  ctx.fill();

  // Bezel texture: subtle carbon-fibre cross-hatch + faint speckle (clipped to the panel).
  ctx.save();
  roundRect(ctx, 6, 6, geo.canvasW - 12, geo.canvasH - 12, 22);
  ctx.clip();
  ctx.strokeStyle = theme.green;
  ctx.lineWidth = 1;
  ctx.globalAlpha = 0.035;
  const step = 9;
  for (let d = -geo.canvasH; d < geo.canvasW; d += step) {
    ctx.beginPath();
    ctx.moveTo(d, 0);
    ctx.lineTo(d + geo.canvasH, geo.canvasH);
    ctx.stroke();
  }
  for (let d = 0; d < geo.canvasW + geo.canvasH; d += step) {
    ctx.beginPath();
    ctx.moveTo(d, 0);
    ctx.lineTo(d - geo.canvasH, geo.canvasH);
    ctx.stroke();
  }
  // Faint deterministic speckle for a matte panel feel.
  ctx.globalAlpha = 0.05;
  ctx.fillStyle = theme.greenDim;
  for (let i = 0; i < 1400; i++) {
    const x = (i * 977) % geo.canvasW;
    const y = (i * 613) % geo.canvasH;
    ctx.fillRect(x, y, 1, 1);
  }
  ctx.restore();

  // Bezel mounting hardware.
  ctx.fillStyle = theme.greenDim;
  const screws: [number, number][] = [
    [28, 28],
    [geo.canvasW - 28, 28],
    [28, geo.canvasH - 28],
    [geo.canvasW - 28, geo.canvasH - 28],
    [geo.canvasW / 2, 16],
    [geo.canvasW / 2, geo.canvasH - 16],
    [16, geo.canvasH / 2],
    [geo.canvasW - 16, geo.canvasH / 2],
  ];
  for (const [sx, sy] of screws) {
    ctx.beginPath();
    ctx.arc(sx, sy, 3, 0, Math.PI * 2);
    ctx.fill();
  }

  // Scope border: green phosphor screen, rounded, distinct from the dark bezel.
  ctx.fillStyle = '#0c2417';
  roundRect(ctx, geo.left - 6, geo.top - 6, geo.width + 12, geo.height + 12, 14);
  ctx.fill();
  ctx.strokeStyle = theme.frame;
  ctx.lineWidth = theme.lineThick;
  roundRect(ctx, geo.left - 6, geo.top - 6, geo.width + 12, geo.height + 12, 14);
  ctx.stroke();

  // Inner scan rectangle (the "scope within the screen") with corner brackets.
  ctx.strokeStyle = theme.frame;
  ctx.lineWidth = theme.lineThin;
  ctx.strokeRect(geo.iLeft, geo.iTop, geo.iWidth, geo.iHeight);
  drawCornerBrackets(ctx, geo);

  // Faint center azimuth reference.
  ctx.save();
  ctx.globalAlpha = 0.35;
  ctx.strokeStyle = theme.greenDim;
  ctx.setLineDash([4, 6]);
  ctx.beginPath();
  ctx.moveTo(geo.icx, geo.iTop);
  ctx.lineTo(geo.icx, geo.iBottom);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();

  // Range gridlines (inside the scan area) + numerals (just left of it).
  for (let i = 0; i <= 4; i++) {
    const frac = i / 4;
    const r = geo.rangeScale * frac;
    const y = geo.y(r);
    ctx.save();
    ctx.globalAlpha = i === 0 || i === 4 ? 0.5 : 0.22;
    ctx.strokeStyle = theme.greenDim;
    ctx.beginPath();
    ctx.moveTo(geo.iLeft, y);
    ctx.lineTo(geo.iRight, y);
    ctx.stroke();
    ctx.restore();
    if (i > 0) label(ctx, String(Math.round(r)), geo.iLeft + 6, y + 16, theme.textDim, theme, 'left', theme.fontSmall);
  }

  // Azimuth ticks (top edge of the scan area).
  for (let k = -2; k <= 2; k++) {
    const az = (k / 2) * geo.azHalf;
    const x = geo.x(az);
    ctx.strokeStyle = theme.greenDim;
    ctx.beginPath();
    ctx.moveTo(x, geo.iTop);
    ctx.lineTo(x, geo.iTop - 7);
    ctx.stroke();
  }

  // Corner labels (inside the screen, like the reference).
  // Mode is shown big in the top-left corner (authentic DDI); bars now live on
  // button 1, so only the azimuth width is annotated here.
  label(ctx, vm.radar.mode, geo.left + 8, geo.top + 18, theme.greenBright, theme, 'left', theme.fontLarge);
  label(ctx, `±${vm.radar.azHalfWidthDeg}°`, geo.left + 90, geo.top + 16, theme.green, theme, 'left');
  if (vm.ownship.weaponLabel) {
    label(ctx, vm.ownship.weaponLabel, geo.right - 8, geo.top + 16, theme.green, theme, 'right');
  }
  label(ctx, 'MED', geo.left + 8, geo.bottom - 10, theme.green, theme, 'left');

  // Antenna elevation readout (mid-right inner edge; clear of button 11's label).
  label(
    ctx,
    `EL ${vm.radar.antennaElevDeg >= 0 ? '+' : ''}${vm.radar.antennaElevDeg.toFixed(0)}°`,
    geo.iRight - 8,
    (geo.iTop + geo.iBottom) / 2,
    theme.amber,
    theme,
    'right',
    theme.fontSmall,
  );
}
