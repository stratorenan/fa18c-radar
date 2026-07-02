import { describe, it, expect } from 'vitest';
import { makeGeo } from '../../src/render/scope';
import type { ViewModel } from '../../src/sim/types';

const canvas = { width: 800, height: 800 } as unknown as HTMLCanvasElement;

function vmWith(azHalf: number, rangeScale: number): ViewModel {
  return {
    radar: { azHalfWidthDeg: azHalf, scanAzHalfWidthDeg: azHalf, rangeScaleNm: rangeScale },
  } as unknown as ViewModel;
}

describe('scope geometry inverse (mouse TDC)', () => {
  it('invX/invY invert x/y across the scope', () => {
    const geo = makeGeo(canvas, vmWith(40, 40));
    for (const az of [-70, -30, 0, 25, 70]) {
      expect(geo.invX(geo.x(az))).toBeCloseTo(az, 6);
    }
    for (const r of [0, 10, 20, 40]) {
      expect(geo.invY(geo.y(r))).toBeCloseTo(r, 6);
    }
  });

  it('maps the inner scan-area corners to a fixed ±70° picture (azimuth only shrinks the sweep)', () => {
    // Picture scale is fixed at ±70° regardless of the scan width setting.
    const narrow = makeGeo(canvas, vmWith(20, 80));
    expect(narrow.invX(narrow.iLeft)).toBeCloseTo(-70, 6);
    expect(narrow.invX(narrow.iRight)).toBeCloseTo(70, 6);
    expect(narrow.invY(narrow.iBottom)).toBeCloseTo(0, 6);
    expect(narrow.invY(narrow.iTop)).toBeCloseTo(80, 6);

    // Changing the scan width must NOT rescale the picture: edges stay at ±70°.
    const wide = makeGeo(canvas, vmWith(70, 80));
    expect(wide.invX(wide.iLeft)).toBeCloseTo(-70, 6);
    expect(wide.invX(wide.iRight)).toBeCloseTo(70, 6);
    // scanAzHalf tracks the radar setting; azHalf (display) stays fixed.
    expect(narrow.scanAzHalf).toBe(20);
    expect(wide.scanAzHalf).toBe(70);
    expect(narrow.azHalf).toBe(wide.azHalf);
  });
});
