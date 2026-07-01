/** Radar symbology primitives drawn on the Canvas 2D context. Browser-facing. */
import type { Theme } from './theme';
import type { TrackView, Allegiance } from '../sim/types';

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
/**
 * An RWS search hit ("brick"). `freshness` (0..1, 1 = newest) fades and shrinks older hits
 * so a repainted contact reads as an aging vertical hit-history trail — the freshest hit is
 * the brightest/largest at the head of the column.
 */
export function drawBrick(ctx: Ctx, x: number, y: number, freshness: number, theme: Theme): void {
  const f = Math.max(0, Math.min(1, freshness));
  ctx.globalAlpha = 0.25 + 0.75 * f;
  ctx.fillStyle = f > 0.6 ? theme.greenBright : f > 0.3 ? theme.green : theme.greenDim;
  const hw = 2.5 + 2 * f; // freshest ~4.5 wide → oldest ~2.5
  const hh = 2 + 1.5 * f;
  ctx.fillRect(x - hw, y - hh, hw * 2, hh * 2);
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
  readout: { rangeNm: number; bearingDeg: number; closureKn: number; altFt: number; rangeAmbiguous: boolean },
  theme: Theme,
): void {
  const lines = [
    readout.rangeAmbiguous ? 'RNG AMB' : `${readout.rangeNm.toFixed(1)} NM`,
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

/** Allegiance fill color: green = friend, red = hostile, blue-grey = neutral, amber = unknown. */
export function idColor(idState: Allegiance, theme: Theme): string {
  switch (idState) {
    case 'HOSTILE':
      return theme.red;
    case 'FRIEND':
      return theme.green;
    case 'NEUTRAL':
      return theme.neutral;
    default:
      return theme.amber; // UNKNOWN
  }
}

function drawStar(ctx: Ctx, x: number, y: number, color: string): void {
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  for (let i = 0; i < 3; i++) {
    const a = (i * 60 * Math.PI) / 180;
    ctx.moveTo(x - 5 * Math.cos(a), y - 5 * Math.sin(a));
    ctx.lineTo(x + 5 * Math.cos(a), y + 5 * Math.sin(a));
  }
  ctx.stroke();
}

/** A TWS/STT track file: allegiance-filled block, heading vector, altitude, designation. */
export function drawTrack(
  ctx: Ctx,
  x: number,
  y: number,
  t: TrackView,
  relHeadingDeg: number,
  theme: Theme,
  colorblind: boolean,
  hovered: boolean,
): void {
  // MSI fusion: show the off-board (datalink) identity until own-sensor IFF resolves it.
  const shown = t.idState !== 'UNKNOWN' ? t.idState : (t.dlIdState ?? 'UNKNOWN');
  const color = idColor(shown, theme);
  ctx.save();
  if (t.state === 'COASTING') ctx.globalAlpha = 0.45;

  ctx.fillStyle = color;
  ctx.strokeStyle = color;
  ctx.lineWidth = theme.lineMed;
  // HAFU base symbol by identity: hostile caret, friend dome, neutral square, unknown staple.
  ctx.beginPath();
  if (shown === 'HOSTILE') {
    // Caret / chevron, open at the bottom (DCS hostile HAFU).
    ctx.moveTo(x - 8, y + 5);
    ctx.lineTo(x, y - 8);
    ctx.lineTo(x + 8, y + 5);
    ctx.stroke();
  } else if (shown === 'FRIEND') {
    ctx.arc(x, y + 1, 8, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
  } else if (shown === 'NEUTRAL') {
    ctx.rect(x - 7, y - 7, 14, 14);
    ctx.stroke();
  } else {
    // UNKNOWN: staple, open at the bottom.
    ctx.moveTo(x - 7, y + 6);
    ctx.lineTo(x - 7, y - 7);
    ctx.lineTo(x + 7, y - 7);
    ctx.lineTo(x + 7, y + 6);
    ctx.stroke();
  }

  // Track/velocity vector: a stem emanating from the symbol edge in the track's heading
  // (up = same heading as ownship). Starting outside the symbol keeps the HAFU legible.
  const rad = (relHeadingDeg * Math.PI) / 180;
  const dx = Math.sin(rad);
  const dy = -Math.cos(rad);
  ctx.beginPath();
  ctx.moveTo(x + dx * 10, y + dy * 10);
  ctx.lineTo(x + dx * 27, y + dy * 27);
  ctx.stroke();

  // Altitude in thousands of feet, to the right.
  label(ctx, String(Math.round(t.altFt / 1000)), x + 13, y + 5, theme.text, theme, 'left', theme.fontSmall);

  // Colorblind-safe allegiance letter (H/F/N/U) below the block.
  if (colorblind) {
    label(ctx, shown.charAt(0), x, y + 21, color, theme, 'center', theme.fontSmall);
  }

  // Left of the block: Mach for designated/hovered targets, else the threat rank (1 = highest).
  if (t.designation !== 'NONE' || hovered) {
    label(ctx, `M${(t.speedKn / 660).toFixed(1)}`, x - 13, y + 5, theme.text, theme, 'right', theme.fontSmall);
  } else if (t.rank != null) {
    label(ctx, String(t.rank), x - 13, y + 5, theme.amber, theme, 'right', theme.fontSmall);
  }

  // Designation markers, above the symbol.
  if (t.designation === 'L_AND_S') {
    drawStar(ctx, x, y - 18, theme.amberBright);
  } else if (t.designation === 'DT') {
    ctx.strokeStyle = theme.amber;
    ctx.beginPath();
    ctx.moveTo(x, y - 19);
    ctx.lineTo(x - 5, y - 13);
    ctx.lineTo(x, y - 7);
    ctx.lineTo(x + 5, y - 13);
    ctx.closePath();
    ctx.stroke();
  }

  // STT lock ring.
  if (t.state === 'STT') {
    ctx.strokeStyle = theme.amberBright;
    ctx.lineWidth = theme.lineMed;
    ctx.beginPath();
    ctx.arc(x, y, 15, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}

/** The AMRAAM dynamic-launch-zone (DLZ) staple: Raero/Rmax/Rne/Rmin + a target-range caret. */
export function drawDlz(
  ctx: Ctx,
  x: number,
  yRaero: number,
  yRmax: number,
  yRne: number,
  yRmin: number,
  yTgt: number,
  theme: Theme,
): void {
  ctx.save();
  ctx.strokeStyle = theme.amber;
  ctx.lineWidth = theme.lineMed;
  // Staple spans Raero (top) to Rmin (bottom), capped at each end.
  ctx.beginPath();
  ctx.moveTo(x, yRaero);
  ctx.lineTo(x, yRmin);
  ctx.moveTo(x - 4, yRaero);
  ctx.lineTo(x + 4, yRaero);
  ctx.moveTo(x - 4, yRmin);
  ctx.lineTo(x + 4, yRmin);
  // Rmax tick (Pk-based max range).
  ctx.moveTo(x - 4, yRmax);
  ctx.lineTo(x + 1, yRmax);
  ctx.stroke();
  // No-escape tick (heavier).
  ctx.lineWidth = theme.lineThick;
  ctx.beginPath();
  ctx.moveTo(x - 5, yRne);
  ctx.lineTo(x + 1, yRne);
  ctx.stroke();
  // Target-range caret.
  ctx.fillStyle = theme.amberBright;
  ctx.beginPath();
  ctx.moveTo(x + 3, yTgt - 4);
  ctx.lineTo(x + 9, yTgt);
  ctx.lineTo(x + 3, yTgt + 4);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

/** Missile fly-out cue: a small triangle climbing from ownship toward the target as TTI decays. */
export function drawFlyout(ctx: Ctx, x: number, y: number, theme: Theme): void {
  ctx.save();
  ctx.fillStyle = theme.amberBright;
  ctx.beginPath();
  ctx.moveTo(x, y - 5);
  ctx.lineTo(x + 4, y + 3);
  ctx.lineTo(x - 4, y + 3);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

/** Break-X over a target that is inside minimum range. */
export function drawBreakX(ctx: Ctx, x: number, y: number, theme: Theme): void {
  ctx.strokeStyle = theme.red;
  ctx.lineWidth = theme.lineThick;
  const s = 9;
  ctx.beginPath();
  ctx.moveTo(x - s, y - s);
  ctx.lineTo(x + s, y + s);
  ctx.moveTo(x + s, y - s);
  ctx.lineTo(x - s, y + s);
  ctx.stroke();
}
