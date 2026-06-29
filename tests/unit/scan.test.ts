import { describe, it, expect } from 'vitest';
import {
  initialScan,
  advanceScan,
  azCrossed,
  inAzCoverage,
  inBarElevation,
  barElevationOffset,
  frameTimeSec,
  type ScanConfig,
} from '../../src/sim/radar/scan';

const cfg: ScanConfig = { azHalfWidthDeg: 40, bars: 4 };

describe('scan geometry', () => {
  it('starts at the left azimuth limit, bar 0', () => {
    const s = initialScan(cfg);
    expect(s.azDeg).toBe(-40);
    expect(s.dir).toBe(1);
    expect(s.barIndex).toBe(0);
  });

  it('advances azimuth at the sweep rate', () => {
    const s = initialScan(cfg);
    const r = advanceScan(s, cfg, 0.1); // 70 deg/s * 0.1 = 7 deg
    expect(r.from).toBeCloseTo(-40, 6);
    expect(r.to).toBeCloseTo(-33, 6);
    expect(s.azDeg).toBeCloseTo(-33, 6);
  });

  it('flips direction and advances the bar at a limit', () => {
    const s = initialScan(cfg);
    s.azDeg = 39.5;
    advanceScan(s, cfg, 0.1);
    expect(s.azDeg).toBe(40);
    expect(s.dir).toBe(-1);
    expect(s.barIndex).toBe(1);
  });

  it('frame time grows with bars and width', () => {
    expect(frameTimeSec({ azHalfWidthDeg: 40, bars: 4 })).toBeGreaterThan(
      frameTimeSec({ azHalfWidthDeg: 20, bars: 2 }),
    );
  });

  it('azCrossed detects a target inside the swept interval', () => {
    expect(azCrossed(0, -2, 3)).toBe(true);
    expect(azCrossed(0, 3, -2)).toBe(true); // order-independent
    expect(azCrossed(10, -2, 3)).toBe(false);
  });

  it('inAzCoverage respects the scan width', () => {
    expect(inAzCoverage(45, 60)).toBe(true);
    expect(inAzCoverage(75, 60)).toBe(false);
  });

  it('bars tile contiguously around the antenna tilt', () => {
    expect(barElevationOffset(0, 4)).toBeCloseTo(-2.1, 6);
    expect(barElevationOffset(3, 4)).toBeCloseTo(2.1, 6);
    // a level contact is covered by an inner bar
    expect(inBarElevation(0, 0, 1, 4)).toBe(true);
    expect(inBarElevation(5, 0, 1, 4)).toBe(false);
  });
});
