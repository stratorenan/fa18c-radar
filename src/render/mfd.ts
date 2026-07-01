/**
 * MFD bezel pushbuttons (20, 5 per side) + BRT/CONT knobs.
 *
 * Buttons are numbered 1-20 clockwise from the top-left, matching the F/A-18 DDI:
 *   top    1-5   (left → right)
 *   right  6-10  (top → bottom)
 *   bottom 11-15 (right → left)
 *   left   16-20 (bottom → top)
 *
 * Functions are bound by button NUMBER in DEFS below, so buttons can be defined
 * incrementally. A button with no entry renders only its number (dim) and does
 * nothing when clicked. Defined buttons additionally show a function label tucked
 * just inside the screen edge next to the button.
 */
import { theme } from './theme';
import { label } from './symbology';
import type { ScopeGeo } from './scope';
import type { ViewModel } from '../sim/types';

type Ctx = CanvasRenderingContext2D;

export type MfdAction = 'BARS' | 'MODE' | 'RNG_UP' | 'RNG_DN' | 'AZ' | 'PRF' | 'LTWS';

type Side = 'top' | 'bottom' | 'left' | 'right';

interface MfdDef {
  /** Function bound to the button; omit for a label-only (inert) placeholder. */
  action?: MfdAction;
  /** Dynamic on-screen label for the button (reflects current radar state). */
  label: (vm: ViewModel) => string;
}

/** Button-number → function map. Extend as more buttons are defined. */
const DEFS: Record<number, MfdDef> = {
  1: { action: 'BARS', label: (vm) => `${vm.radar.bars}B` },
  6: { action: 'RNG_UP', label: () => 'RNG+' },
  7: { action: 'RNG_DN', label: () => 'RNG-' },
  8: { label: () => 'SET' },
  9: { label: () => 'RESET' },
  10: { label: () => 'NCTR' },
  11: { action: 'LTWS', label: (vm) => (vm.radar.ltws ? 'LTWS' : 'DATA') },
  12: { label: () => 'CHAN' },
  14: { action: 'AZ', label: (vm) => `${vm.radar.azHalfWidthDeg * 2}°` },
  15: { label: () => 'MODE' },
  16: { action: 'PRF', label: (vm) => vm.radar.prf },
  20: { action: 'MODE', label: (vm) => vm.radar.mode },
};

export interface MfdButton {
  number: number; // DDI bezel number, clockwise from top-left (1-20)
  side: Side;
  x: number;
  y: number;
  w: number;
  h: number;
}

const SQ = 60; // square pushbutton edge
const PRESS_MS = 180; // momentary pressed-flash duration

// Physical (analog) pushbuttons: no persistent on/off state, only a brief
// mechanical pressed flash on click. State is shown by the on-screen labels.
const pressedUntil = new Map<number, number>();

/** Flash a button as momentarily pressed (called from the click handler). */
export function flashMfd(n: number): void {
  pressedUntil.set(n, performance.now() + PRESS_MS);
}

function isPressed(n: number): boolean {
  const t = pressedUntil.get(n);
  return t !== undefined && performance.now() < t;
}

/** The function action bound to a button number, or null if undefined. */
export function mfdActionFor(n: number): MfdAction | null {
  return DEFS[n]?.action ?? null;
}

/** The 20 bezel pushbuttons with their DDI numbers and canvas-space rectangles. */
export function mfdButtons(geo: ScopeGeo): MfdButton[] {
  const slot = (a: number, b: number, i: number): number => a + ((i + 0.5) / 5) * (b - a);
  const out: MfdButton[] = [];
  // Top 1-5 (left → right).
  for (let i = 0; i < 5; i++) {
    out.push({ number: i + 1, side: 'top', x: slot(geo.left, geo.right, i) - SQ / 2, y: geo.top / 2 - SQ / 2, w: SQ, h: SQ });
  }
  // Right 6-10 (top → bottom).
  for (let i = 0; i < 5; i++) {
    out.push({ number: 6 + i, side: 'right', x: (geo.right + geo.canvasW) / 2 - SQ / 2, y: slot(geo.top, geo.bottom, i) - SQ / 2, w: SQ, h: SQ });
  }
  // Bottom 11-15 (right → left); visual slot i is left→right, so number = 15 - i.
  for (let i = 0; i < 5; i++) {
    out.push({ number: 15 - i, side: 'bottom', x: slot(geo.left, geo.right, i) - SQ / 2, y: (geo.bottom + geo.canvasH) / 2 - SQ / 2, w: SQ, h: SQ });
  }
  // Left 16-20 (bottom → top); visual slot i is top→bottom, so number = 20 - i.
  for (let i = 0; i < 5; i++) {
    out.push({ number: 20 - i, side: 'left', x: geo.left / 2 - SQ / 2, y: slot(geo.top, geo.bottom, i) - SQ / 2, w: SQ, h: SQ });
  }
  return out;
}

function knob(ctx: Ctx, x: number, y: number, text: string): void {
  ctx.fillStyle = theme.bezel;
  ctx.strokeStyle = theme.greenDim;
  ctx.lineWidth = theme.lineMed;
  ctx.beginPath();
  ctx.arc(x, y, 13, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x, y - 11);
  ctx.stroke();
  label(ctx, text, x, y + 26, theme.textDim, theme, 'center', theme.fontSmall);
}

export function drawMfd(ctx: Ctx, geo: ScopeGeo, vm: ViewModel): void {
  for (const b of mfdButtons(geo)) {
    const def = DEFS[b.number];
    const pressed = isPressed(b.number);
    // Physical pushbutton: identical raised look at rest; pressed = recessed + brighter.
    ctx.fillStyle = pressed ? theme.greenDim : '#0a1a10';
    ctx.strokeStyle = pressed ? theme.greenBright : theme.greenDim;
    ctx.lineWidth = pressed ? theme.lineThick : theme.lineMed;
    ctx.fillRect(b.x, b.y, b.w, b.h);
    ctx.strokeRect(b.x, b.y, b.w, b.h);
    // Mechanical centre detent.
    ctx.beginPath();
    if (b.side === 'top' || b.side === 'bottom') { ctx.moveTo(b.x + b.w / 2, b.y + 4); ctx.lineTo(b.x + b.w / 2, b.y + b.h - 4); }
    else { ctx.moveTo(b.x + 4, b.y + b.h / 2); ctx.lineTo(b.x + b.w - 4, b.y + b.h / 2); }
    ctx.strokeStyle = pressed ? theme.green : theme.greenDim;
    ctx.lineWidth = theme.lineThin;
    ctx.stroke();

    // Bezel button number in the cap (brighter when the button has a function).
    label(ctx, String(b.number), b.x + b.w / 2, b.y + b.h / 2 + 9, def ? theme.amberBright : theme.textDim, theme, 'center', theme.fontLarge);
    if (!def) continue;

    // Function label, tucked just inside the screen edge next to the button.
    const text = def.label(vm);
    const c = pressed ? theme.greenBright : theme.green;
    if (b.side === 'top') label(ctx, text, b.x + b.w / 2, geo.top + 36, c, theme, 'center', theme.fontSmall);
    else if (b.side === 'bottom') label(ctx, text, b.x + b.w / 2, geo.bottom - 8, c, theme, 'center', theme.fontSmall);
    else if (b.side === 'left') label(ctx, text, geo.left + 6, b.y + b.h / 2 + 4, c, theme, 'left', theme.fontSmall);
    else label(ctx, text, geo.right - 6, b.y + b.h / 2 + 4, c, theme, 'right', theme.fontSmall);
  }
  knob(ctx, geo.left / 2, geo.bottom + 36, 'BRT');
  knob(ctx, (geo.right + geo.canvasW) / 2, geo.bottom + 36, 'CONT');

  // Current range scale, shown inside the screen between RNG+ (6) and RNG- (7).
  const rngY = geo.top + 0.2 * (geo.bottom - geo.top);
  label(ctx, `${vm.radar.rangeScaleNm}`, geo.right - 6, rngY + 2, theme.amberBright, theme, 'right', theme.font);
  label(ctx, 'NM', geo.right - 6, rngY + 18, theme.amber, theme, 'right', theme.fontSmall);
}

/** Hit-test a canvas-space point; returns the pressed button number or null. */
export function mfdButtonAt(geo: ScopeGeo, px: number, py: number): number | null {
  for (const b of mfdButtons(geo)) {
    if (px >= b.x && px <= b.x + b.w && py >= b.y && py <= b.y + b.h) return b.number;
  }
  return null;
}
