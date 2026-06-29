import { describe, it, expect } from 'vitest';
import { makeGeo } from '../../src/render/scope';
import type { ViewModel } from '../../src/sim/types';

const canvas = { width: 800, height: 800 } as unknown as HTMLCanvasElement;

function vmWith(azHalf: number, rangeScale: number): ViewModel {
  return { radar: { azHalfWidthDeg: azHalf, rangeScaleNm: rangeScale } } as unknown as ViewModel;
}

describe('scope geometry inverse (mouse TDC)', () => {
  it('invX/invY invert x/y across the scope', () => {
    const geo = makeGeo(canvas, vmWith(60, 40));
    for (const az of [-60, -30, 0, 25, 60]) {
      expect(geo.invX(geo.x(az))).toBeCloseTo(az, 6);
    }
    for (const r of [0, 10, 20, 40]) {
      expect(geo.invY(geo.y(r))).toBeCloseTo(r, 6);
    }
  });

  it('maps the inner scan-area corners to the azimuth/range extents', () => {
    const geo = makeGeo(canvas, vmWith(20, 80));
    expect(geo.invX(geo.iLeft)).toBeCloseTo(-20, 6);
    expect(geo.invX(geo.iRight)).toBeCloseTo(20, 6);
    expect(geo.invY(geo.iBottom)).toBeCloseTo(0, 6);
    expect(geo.invY(geo.iTop)).toBeCloseTo(80, 6);
  });
});
