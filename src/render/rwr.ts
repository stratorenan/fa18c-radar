/** Radar-warning (RWR) threats + incoming-missile cues. Browser-facing. */
import { theme } from './theme';
import { label } from './symbology';
import type { ScopeGeo } from './scope';
import type { ViewModel } from '../sim/types';

type Ctx = CanvasRenderingContext2D;

function threatCaret(ctx: Ctx, x: number, y: number, color: string): void {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x - 6, y - 8);
  ctx.lineTo(x + 6, y - 8);
  ctx.lineTo(x, y);
  ctx.closePath();
  ctx.fill();
}

export function drawRwr(ctx: Ctx, geo: ScopeGeo, vm: ViewModel): void {
  // Threat emitters: carets at the top of the scope by azimuth (edge-pinned if off-scope).
  for (const r of vm.rwr) {
    const color = r.level === 'SEARCH' ? theme.amber : theme.red;
    const within = Math.abs(r.bearingDeg) <= geo.azHalf;
    const x = within
      ? geo.x(r.bearingDeg)
      : r.bearingDeg < 0
        ? geo.left + 8
        : geo.right - 8;
    threatCaret(ctx, x, geo.top - 4, color);
  }

  if (vm.incoming.length === 0) return;

  // Inbound-missile warning: blinking banner + per-missile bearing / time-to-impact.
  const blink = Math.floor(vm.time * 4) % 2 === 0;
  if (blink) {
    label(ctx, 'MISSILE', geo.cx, geo.top - 44, theme.redBright, theme, 'center', theme.fontLarge);
  }
  const soonest = [...vm.incoming].sort((a, b) => a.ttiSec - b.ttiSec)[0];
  const brg = Math.round(((soonest.bearingDeg % 360) + 360) % 360)
    .toString()
    .padStart(3, '0');
  label(
    ctx,
    `MSL ${brg}  TTI ${Math.max(0, soonest.ttiSec).toFixed(0)}`,
    geo.cx,
    geo.top - 28,
    theme.redBright,
    theme,
    'center',
  );
}
