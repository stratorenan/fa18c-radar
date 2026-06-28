import { describe, it, expect } from 'vitest';
import {
  horizontalRangeNm,
  slantRangeNm,
  bearingDeg,
  closureKn,
  relativeAzDeg,
  aspectDeg,
  elevationDeg,
} from '../../src/sim/math';
import type { Vec3 } from '../../src/sim/types';

const at = (x: number, y: number, alt = 0): Vec3 => ({ x, y, alt });

describe('math geometry', () => {
  it('computes horizontal range', () => {
    expect(horizontalRangeNm(at(0, 0), at(3, 4))).toBeCloseTo(5, 10);
  });

  it('computes bearing (north/east/south/west)', () => {
    expect(bearingDeg(at(0, 0), at(0, 1))).toBeCloseTo(0, 6);
    expect(bearingDeg(at(0, 0), at(1, 0))).toBeCloseTo(90, 6);
    expect(bearingDeg(at(0, 0), at(0, -1))).toBeCloseTo(180, 6);
    expect(bearingDeg(at(0, 0), at(-1, 0))).toBeCloseTo(270, 6);
  });

  it('computes head-on closure as the sum of speeds', () => {
    // own at origin heading north 400kn; tgt 50nm north heading south 400kn
    const vc = closureKn(at(0, 0), 0, 400, at(0, 50), 180, 400);
    expect(vc).toBeCloseTo(800, 6);
  });

  it('computes zero closure for co-speed parallel and for beam', () => {
    expect(closureKn(at(0, 0), 0, 400, at(0, 50), 0, 400)).toBeCloseTo(0, 6);
    // tgt to the east flying north — pure beam, instantaneous closure ~0
    expect(closureKn(at(0, 0), 0, 400, at(50, 0), 0, 400)).toBeCloseTo(0, 6);
  });

  it('computes signed relative azimuth vs ownship heading', () => {
    expect(relativeAzDeg(0, 30)).toBeCloseTo(30, 6);
    expect(relativeAzDeg(0, 330)).toBeCloseTo(-30, 6);
    expect(relativeAzDeg(90, 60)).toBeCloseTo(-30, 6);
  });

  it('computes aspect (hot = 0, cold = 180)', () => {
    expect(aspectDeg(at(0, 0), at(0, 50), 180)).toBeCloseTo(0, 6); // nose-on
    expect(aspectDeg(at(0, 0), at(0, 50), 0)).toBeCloseTo(180, 6); // tail
  });

  it('computes elevation including altitude', () => {
    // 1nm horizontal, 6076.12 ft up => 45 degrees
    expect(elevationDeg(at(0, 0, 0), at(0, 1, 6076.12))).toBeCloseTo(45, 4);
    expect(elevationDeg(at(0, 0, 0), at(0, 1, 0))).toBeCloseTo(0, 6);
  });

  it('slant range exceeds horizontal range when altitude differs', () => {
    expect(slantRangeNm(at(0, 0, 0), at(0, 1, 6076.12))).toBeGreaterThan(
      horizontalRangeNm(at(0, 0, 0), at(0, 1, 6076.12)),
    );
  });
});
