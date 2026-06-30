/** Always-available controls + symbology legend panel. Browser-facing. */
import { theme } from './theme';
import { label } from './symbology';
import type { ScopeGeo } from './scope';

type Ctx = CanvasRenderingContext2D;

type Row = readonly [key: string, desc: string];

const SECTIONS: { title: string; rows: Row[] }[] = [
  {
    title: 'RADAR',
    rows: [
      ['Tab', 'swap RWS / TWS'],
      ['R / T / V', 'RWS / TWS / ACM'],
      ['[   ]', 'range'],
      [',   .', 'azimuth'],
      ['B', 'bars'],
      ['PgUp / Dn', 'tilt'],
    ],
  },
  {
    title: 'TRACK',
    rows: [
      ['WASD / mouse', 'TDC slew'],
      ['click / Enter', 'designate'],
      ['Bksp', 'undesignate / step'],
      ['F', 'DT2'],
      ['Z', 'STT lock'],
      ['G', 'AUTO scan'],
      ['J', 'HITS'],
      ['E', 'identify (IFF)'],
    ],
  },
  {
    title: 'FIGHT',
    rows: [
      ['Q', 'cycle weapon'],
      ['Space', 'FIRE'],
      ['N', 'notch'],
      ['X', 'extend'],
      ['C', 'crank'],
      ['H', 'hot'],
      ['P', 'pause'],
      ['1 - 4', 'time accel'],
    ],
  },
  {
    title: 'SYSTEM',
    rows: [
      ['L', 'legend'],
      ['K', 'colorblind'],
      ['M', 'audio'],
    ],
  },
];

const COLOR_KEY: { color: keyof typeof theme; text: string }[] = [
  { color: 'green', text: 'friend / raw return' },
  { color: 'red', text: 'hostile' },
  { color: 'amber', text: 'unknown / system' },
  { color: 'neutral', text: 'neutral' },
];

export function drawLegend(ctx: Ctx, geo: ScopeGeo): void {
  const x = geo.left + 18;
  const y = geo.top + 18;
  const w = 300;
  const pad = 14;
  const rowH = 17;
  const rowCount = SECTIONS.reduce((n, s) => n + s.rows.length, 0);
  const h = 34 + SECTIONS.length * 30 + rowCount * rowH + 28 + COLOR_KEY.length * 16 + 12;

  ctx.save();
  ctx.fillStyle = 'rgba(8, 22, 14, 0.92)';
  ctx.strokeStyle = theme.frame;
  ctx.lineWidth = theme.lineMed;
  ctx.fillRect(x, y, w, h);
  ctx.strokeRect(x, y, w, h);

  const left = x + pad;
  const right = x + w - pad;
  let cy = y + 22;
  label(ctx, '// CONTROLS', left, cy, theme.amber, theme, 'left');
  cy += 12;

  for (const sec of SECTIONS) {
    cy += 14;
    label(ctx, sec.title, left, cy, theme.greenBright, theme, 'left', theme.fontSmall);
    ctx.strokeStyle = theme.greenDim;
    ctx.lineWidth = theme.lineThin;
    ctx.beginPath();
    ctx.moveTo(left, cy + 5);
    ctx.lineTo(right, cy + 5);
    ctx.stroke();
    cy += 16;
    for (const [key, desc] of sec.rows) {
      label(ctx, key, left, cy, theme.text, theme, 'left', theme.fontSmall);
      label(ctx, desc, right, cy, theme.textDim, theme, 'right', theme.fontSmall);
      cy += rowH;
    }
  }

  cy += 14;
  label(ctx, 'SYMBOLOGY', left, cy, theme.greenBright, theme, 'left', theme.fontSmall);
  cy += 16;
  for (const k of COLOR_KEY) {
    ctx.fillStyle = theme[k.color] as string;
    ctx.fillRect(left, cy - 8, 10, 10);
    label(ctx, k.text, left + 18, cy, theme.textDim, theme, 'left', theme.fontSmall);
    cy += 16;
  }
  ctx.restore();
}
