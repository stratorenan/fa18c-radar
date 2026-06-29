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
  active: boolean;
}

const PB = 26; // pushbutton long edge
const PT = 12; // pushbutton short edge

/** 20 bezel pushbuttons (5/side); functional ones carry an action + on-screen label. */
export function mfdButtons(geo: ScopeGeo, vm: ViewModel): MfdButton[] {
  const r = vm.radar;
  const btns: MfdButton[] = [];
  const slot = (a: number, b: number, i: number): number => a + ((i + 0.5) / 5) * (b - a);

  const top: { action: MfdAction | null; label: string; active: boolean }[] = [
    { action: 'RWS', label: 'RWS', active: r.mode === 'RWS' },
    { action: 'TWS', label: 'TWS', active: r.mode === 'TWS' },
    { action: null, label: 'STT', active: r.mode === 'STT' },
    { action: 'BARS', label: `${r.bars}B`, active: false },
    { action: null, label: '', active: false },
  ];
  top.forEach((b, i) => btns.push({ ...b, side: 'top', w: PB, h: PT, x: slot(geo.left, geo.right, i) - PB / 2, y: geo.top / 2 - PT / 2 }));
  const bottom: { action: MfdAction | null; label: string; active: boolean }[] = [
    { action: null, label: '', active: false },
    { action: 'ID', label: 'ID', active: false },
    { action: 'WPN', label: 'WPN', active: false },
    { action: 'FIRE', label: 'FIRE', active: false },
    { action: null, label: '', active: false },
  ];
  bottom.forEach((b, i) => btns.push({ ...b, side: 'bottom', w: PB, h: PT, x: slot(geo.left, geo.right, i) - PB / 2, y: (geo.bottom + geo.canvasH) / 2 - PT / 2 }));

  const left: { action: MfdAction | null; label: string; active: boolean }[] = [
    { action: 'RNG_UP', label: 'RNG+', active: false },
    { action: 'RNG_DN', label: 'RNG-', active: false },
    { action: null, label: '', active: false },
    { action: 'HITS', label: 'HITS', active: r.showBricks },
    { action: 'DT2', label: 'DT2', active: false },
  ];
  left.forEach((b, i) => btns.push({ ...b, side: 'left', w: PT, h: PB, x: geo.left / 2 - PT / 2, y: slot(geo.top, geo.bottom, i) - PB / 2 }));
  const right: { action: MfdAction | null; label: string; active: boolean }[] = [
    { action: 'AZ_UP', label: 'AZ+', active: false },
    { action: 'AZ_DN', label: 'AZ-', active: false },
    { action: 'AUTO', label: r.scanCentering, active: r.scanCentering === 'AUTO' },
    { action: null, label: '', active: false },
    { action: null, label: '', active: false },
  ];
  right.forEach((b, i) => btns.push({ ...b, side: 'right', w: PT, h: PB, x: (geo.right + geo.canvasW) / 2 - PT / 2, y: slot(geo.top, geo.bottom, i) - PB / 2 }));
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
  for (const b of mfdButtons(geo, vm)) {
    ctx.fillStyle = b.active ? theme.greenDim : '#081610';
    ctx.strokeStyle = b.active ? theme.greenBright : theme.greenDim;
    ctx.lineWidth = theme.lineMed;
    ctx.fillRect(b.x, b.y, b.w, b.h);
    ctx.strokeRect(b.x, b.y, b.w, b.h);
    ctx.beginPath();
    if (b.w > b.h) { ctx.moveTo(b.x + b.w / 2, b.y + 2); ctx.lineTo(b.x + b.w / 2, b.y + b.h - 2); }
    else { ctx.moveTo(b.x + 2, b.y + b.h / 2); ctx.lineTo(b.x + b.w - 2, b.y + b.h / 2); }
    ctx.strokeStyle = theme.greenDim;
    ctx.stroke();
    if (!b.label) continue;
    const c = b.active ? theme.greenBright : theme.green;
    if (b.side === 'top') label(ctx, b.label, b.x + b.w / 2, geo.top + 16, c, theme, 'center', theme.fontSmall);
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
