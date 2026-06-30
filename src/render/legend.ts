/** On-scope symbology color key (toggled with L). Controls live in the DOM panel. Browser-facing. */
import { theme } from './theme';
import { label } from './symbology';
import type { ScopeGeo } from './scope';

type Ctx = CanvasRenderingContext2D;

const COLOR_KEY: { color: keyof typeof theme; text: string }[] = [
  { color: 'green', text: 'friend / raw return' },
  { color: 'red', text: 'hostile' },
  { color: 'amber', text: 'unknown / system' },
  { color: 'neutral', text: 'neutral' },
];

export function drawLegend(ctx: Ctx, geo: ScopeGeo): void {
  const x = geo.left + 18;
  const y = geo.top + 18;
  const w = 230;
  const h = 34 + COLOR_KEY.length * 18 + 10;

  ctx.save();
  ctx.fillStyle = 'rgba(8, 22, 14, 0.92)';
  ctx.strokeStyle = theme.frame;
  ctx.lineWidth = theme.lineMed;
  ctx.fillRect(x, y, w, h);
  ctx.strokeRect(x, y, w, h);

  label(ctx, 'SYMBOLOGY', x + 12, y + 22, theme.greenBright, theme, 'left');
  COLOR_KEY.forEach((k, i) => {
    ctx.fillStyle = theme[k.color] as string;
    ctx.fillRect(x + 12, y + 34 + i * 18, 11, 11);
    label(ctx, k.text, x + 30, y + 44 + i * 18, theme.textDim, theme, 'left', theme.fontSmall);
  });
  ctx.restore();
}
