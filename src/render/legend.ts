/** Always-available controls + symbology legend panel. Browser-facing. */
import { theme } from './theme';
import { label } from './symbology';
import type { ScopeGeo } from './scope';

type Ctx = CanvasRenderingContext2D;

const CONTROL_LINES = [
  '[ ] range    , . az    B bars',
  'PgUp/PgDn tilt    arrows / mouse TDC',
  'R / T / A   RWS / TWS / ACM',
  'click/Enter designate   D DT2   S lock STT',
  'Bksp step / swap L&S↔DT2   Tab cycle L&S',
  'I identify    W weapon    Space FIRE',
  'N notch   X extend   H hot   P pause',
  '1-4 time accel    L legend    K colorblind    M audio',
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
  const w = 320;
  const h = 30 + CONTROL_LINES.length * 18 + 28 + COLOR_KEY.length * 16 + 12;

  ctx.save();
  ctx.fillStyle = 'rgba(8, 22, 14, 0.92)';
  ctx.strokeStyle = theme.frame;
  ctx.lineWidth = theme.lineMed;
  ctx.fillRect(x, y, w, h);
  ctx.strokeRect(x, y, w, h);

  label(ctx, 'CONTROLS', x + 12, y + 20, theme.greenBright, theme, 'left');
  CONTROL_LINES.forEach((l, i) =>
    label(ctx, l, x + 12, y + 40 + i * 18, theme.textDim, theme, 'left', theme.fontSmall),
  );

  const ky = y + 40 + CONTROL_LINES.length * 18 + 8;
  label(ctx, 'SYMBOLOGY', x + 12, ky, theme.greenBright, theme, 'left');
  COLOR_KEY.forEach((k, i) => {
    ctx.fillStyle = theme[k.color] as string;
    ctx.fillRect(x + 12, ky + 8 + i * 16, 10, 10);
    label(ctx, k.text, x + 30, ky + 17 + i * 16, theme.textDim, theme, 'left', theme.fontSmall);
  });
  ctx.restore();
}
