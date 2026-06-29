/** MFD bezel pushbuttons (20, 5 per side) + BRT/CONT knobs. Authentic F/A-18 DDI layout. */
import { theme } from './theme';
import { label } from './symbology';
import type { ScopeGeo } from './scope';
import type { ViewModel } from '../sim/types';

type Ctx = CanvasRenderingContext2D;

export type MfdAction =
  | 'RWS' | 'TWS' | 'RNG_DN' | 'RNG_UP' | 'BARS'
  | 'AZ_DN' | 'AZ_UP' | 'AUTO' | 'HITS' | 'DT2'
  | 'ID' | 'WPN' | 'FIRE';

type Side = 'top' | 'bottom' | 'left' | 'right';

export interface MfdButton {
  action: MfdAction | null; // null = inert/decorative pushbutton
  label: string;
  side: Side;
  x: number;
  y: number;
  w: number;
  h: number;
}

const SQ = 60; // square pushbutton edge
const PRESS_MS = 180; // how long the momentary pressed look lasts

// These are physical (analog) pushbuttons: they have no persistent on/off state,
// only a brief mechanical "pressed" flash when clicked. State is shown by the
// on-screen labels/HUD, not by the buttons themselves.
const pressedUntil = new Map<MfdAction, number>();

/** Flash a button as momentarily pressed (called from the click handler). */
export function flashMfd(a: MfdAction): void {
  pressedUntil.set(a, performance.now() + PRESS_MS);
}

function isPressed(a: MfdAction | null): boolean {
  if (!a) return false;
  const t = pressedUntil.get(a);
  return t !== undefined && performance.now() < t;
}

/** 20 bezel pushbuttons (5/side); functional ones carry an action + on-screen label. */
export function mfdButtons(geo: ScopeGeo, vm: ViewModel): MfdButton[] {
  const r = vm.radar;
  const btns: MfdButton[] = [];
  const slot = (a: number, b: number, i: number): number => a + ((i + 0.5) / 5) * (b - a);

  const top: { action: MfdAction | null; label: string }[] = [
    { action: 'RWS', label: 'RWS' },
    { action: 'TWS', label: 'TWS' },
    { action: null, label: 'STT' },
    { action: 'BARS', label: `${r.bars}B` },
    { action: null, label: '' },
  ];
  top.forEach((b, i) => btns.push({ ...b, side: 'top', w: SQ, h: SQ, x: slot(geo.left, geo.right, i) - SQ / 2, y: geo.top / 2 - SQ / 2 }));
  const bottom: { action: MfdAction | null; label: string }[] = [
    { action: null, label: '' },
    { action: 'ID', label: 'ID' },
    { action: 'WPN', label: 'WPN' },
    { action: 'FIRE', label: 'FIRE' },
    { action: null, label: '' },
  ];
  bottom.forEach((b, i) => btns.push({ ...b, side: 'bottom', w: SQ, h: SQ, x: slot(geo.left, geo.right, i) - SQ / 2, y: (geo.bottom + geo.canvasH) / 2 - SQ / 2 }));

  const left: { action: MfdAction | null; label: string }[] = [
    { action: 'RNG_UP', label: 'RNG+' },
    { action: 'RNG_DN', label: 'RNG-' },
    { action: null, label: '' },
    { action: 'HITS', label: 'HITS' },
    { action: 'DT2', label: 'DT2' },
  ];
  left.forEach((b, i) => btns.push({ ...b, side: 'left', w: SQ, h: SQ, x: geo.left / 2 - SQ / 2, y: slot(geo.top, geo.bottom, i) - SQ / 2 }));
  const right: { action: MfdAction | null; label: string }[] = [
    { action: 'AZ_UP', label: 'AZ+' },
    { action: 'AZ_DN', label: 'AZ-' },
    { action: 'AUTO', label: r.scanCentering },
    { action: null, label: '' },
    { action: null, label: '' },
  ];
  right.forEach((b, i) => btns.push({ ...b, side: 'right', w: SQ, h: SQ, x: (geo.right + geo.canvasW) / 2 - SQ / 2, y: slot(geo.top, geo.bottom, i) - SQ / 2 }));
  return btns;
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
  let bi = 0;
  for (const b of mfdButtons(geo, vm)) {
    bi++;
    const pressed = isPressed(b.action);
    // Physical pushbutton: identical raised look at rest; pressed = recessed + brighter.
    ctx.fillStyle = pressed ? theme.greenDim : '#0a1a10';
    ctx.strokeStyle = pressed ? theme.greenBright : theme.greenDim;
    ctx.lineWidth = pressed ? theme.lineThick : theme.lineMed;
    ctx.fillRect(b.x, b.y, b.w, b.h);
    ctx.strokeRect(b.x, b.y, b.w, b.h);
    // Center notch (mechanical detent).
    ctx.beginPath();
    if (b.side === 'top' || b.side === 'bottom') { ctx.moveTo(b.x + b.w / 2, b.y + 4); ctx.lineTo(b.x + b.w / 2, b.y + b.h - 4); }
    else { ctx.moveTo(b.x + 4, b.y + b.h / 2); ctx.lineTo(b.x + b.w - 4, b.y + b.h / 2); }
    ctx.strokeStyle = pressed ? theme.green : theme.greenDim;
    ctx.lineWidth = theme.lineThin;
    ctx.stroke();
    // TEMP(test): number every button 1..20 inside the cap — remove when done.
    label(ctx, String(bi), b.x + b.w / 2, b.y + b.h / 2 + 9, theme.amberBright, theme, 'center', theme.fontLarge);
    if (!b.label) continue;
    // On-screen label, tucked just inside the edge next to the button.
    const c = pressed ? theme.greenBright : theme.green;
    if (b.side === 'top') label(ctx, b.label, b.x + b.w / 2, geo.top + 36, c, theme, 'center', theme.fontSmall);
    else if (b.side === 'bottom') label(ctx, b.label, b.x + b.w / 2, geo.bottom - 8, c, theme, 'center', theme.fontSmall);
    else if (b.side === 'left') label(ctx, b.label, geo.left + 6, b.y + b.h / 2 + 4, c, theme, 'left', theme.fontSmall);
    else label(ctx, b.label, geo.right - 6, b.y + b.h / 2 + 4, c, theme, 'right', theme.fontSmall);
  }
  knob(ctx, geo.left / 2, geo.bottom + 36, 'BRT');
  knob(ctx, (geo.right + geo.canvasW) / 2, geo.bottom + 36, 'CONT');
}

/** Hit-test a canvas-space point; returns the pressed action or null. */
export function mfdButtonAt(geo: ScopeGeo, vm: ViewModel, px: number, py: number): MfdAction | null {
  for (const b of mfdButtons(geo, vm)) {
    if (!b.action) continue;
    if (px >= b.x && px <= b.x + b.w && py >= b.y && py <= b.y + b.h) return b.action;
  }
  return null;
}
