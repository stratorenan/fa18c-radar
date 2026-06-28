/** Radar symbology primitives drawn on the Canvas 2D context. Browser-facing. */
import type { Theme } from './theme';

type Ctx = CanvasRenderingContext2D;

export function label(
  ctx: Ctx,
  text: string,
  x: number,
  y: number,
  color: string,
  theme: Theme,
  align: CanvasTextAlign = 'left',
  font: string = theme.font,
): void {
  ctx.font = font;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(text, x, y);
}

/** A raw search return ("brick"); fades with age. */
export function drawBrick(ctx: Ctx, x: number, y: number, ageFrames: number, theme: Theme): void {
  const maxAge = 8 * 60;
  const a = Math.max(0.2, 1 - ageFrames / maxAge);
  ctx.globalAlpha = a;
  ctx.fillStyle = theme.green;
  ctx.fillRect(x - 4, y - 3, 8, 6);
  ctx.globalAlpha = 1;
}

/** The acquisition cursor / TD box (amber corner brackets). */
export function drawCursor(ctx: Ctx, x: number, y: number, theme: Theme): void {
  ctx.strokeStyle = theme.amber;
  ctx.lineWidth = theme.lineMed;
  const s = 10;
  const c = 5;
  ctx.beginPath();
  ctx.moveTo(x - s, y - s + c); ctx.lineTo(x - s, y - s); ctx.lineTo(x - s + c, y - s);
  ctx.moveTo(x + s - c, y - s); ctx.lineTo(x + s, y - s); ctx.lineTo(x + s, y - s + c);
  ctx.moveTo(x - s, y + s - c); ctx.lineTo(x - s, y + s); ctx.lineTo(x - s + c, y + s);
  ctx.moveTo(x + s - c, y + s); ctx.lineTo(x + s, y + s); ctx.lineTo(x + s, y + s - c);
  ctx.stroke();
}

/** The vertical antenna scan line. */
export function drawScanLine(ctx: Ctx, x: number, top: number, bottom: number, theme: Theme): void {
  ctx.save();
  ctx.globalAlpha = 0.55;
  ctx.strokeStyle = theme.greenBright;
  ctx.lineWidth = theme.lineThin;
  ctx.beginPath();
  ctx.moveTo(x, top);
  ctx.lineTo(x, bottom);
  ctx.stroke();
  ctx.restore();
}

/** An amber inverted-triangle elevation caret with an altitude/level label. */
export function drawElevCaret(ctx: Ctx, x: number, y: number, text: string, theme: Theme): void {
  ctx.fillStyle = theme.amber;
  ctx.beginPath();
  ctx.moveTo(x - 9, y);
  ctx.lineTo(x + 9, y);
  ctx.lineTo(x, y + 11);
  ctx.closePath();
  ctx.fill();
  label(ctx, text, x, y + 8, theme.bg, theme, 'center', theme.fontSmall);
}

/** The TDC readout block shown next to the cursor when it is over a contact. */
export function drawReadout(
  ctx: Ctx,
  x: number,
  y: number,
  readout: { rangeNm: number; bearingDeg: number; closureKn: number; altFt: number },
  theme: Theme,
): void {
  const lines = [
    `${readout.rangeNm.toFixed(1)} NM`,
    `${Math.round(((readout.bearingDeg % 360) + 360) % 360)
      .toString()
      .padStart(3, '0')}`,
    `${Math.round(readout.altFt / 1000)}K`,
    `Vc ${Math.round(readout.closureKn)}`,
  ];
  lines.forEach((l, i) => label(ctx, l, x + 14, y - 14 + i * 12, theme.amberBright, theme, 'left', theme.fontSmall));
}

/** Ownship caret at the bottom of the scope. */
export function drawOwnship(ctx: Ctx, x: number, y: number, theme: Theme): void {
  ctx.strokeStyle = theme.greenBright;
  ctx.lineWidth = theme.lineMed;
  ctx.beginPath();
  ctx.moveTo(x - 7, y + 7);
  ctx.lineTo(x, y - 8);
  ctx.lineTo(x + 7, y + 7);
  ctx.stroke();
}
