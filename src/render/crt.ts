/** CRT / phosphor post-processing: scanlines + vignette. Browser-facing. */
type Ctx = CanvasRenderingContext2D;

let vignette: CanvasGradient | null = null;
let vignetteKey = '';

export function drawCrt(ctx: Ctx, w: number, h: number): void {
  // Scanlines.
  ctx.save();
  ctx.globalAlpha = 0.05;
  ctx.fillStyle = '#000000';
  for (let y = 0; y < h; y += 3) ctx.fillRect(0, y, w, 1);
  ctx.restore();

  // Vignette (gradient cached for the current canvas size).
  const key = `${w}x${h}`;
  if (!vignette || vignetteKey !== key) {
    const g = ctx.createRadialGradient(w / 2, h / 2, h * 0.32, w / 2, h / 2, h * 0.72);
    g.addColorStop(0, 'rgba(0,0,0,0)');
    g.addColorStop(1, 'rgba(0,0,0,0.5)');
    vignette = g;
    vignetteKey = key;
  }
  ctx.save();
  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, w, h);
  ctx.restore();
}
