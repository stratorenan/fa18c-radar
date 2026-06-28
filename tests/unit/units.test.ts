import { describe, it, expect } from 'vitest';
import { toRad, toDeg, ftToNm, nmToFt, knotsToNmPerSec, wrapDeg, wrapDegSigned, clamp } from '../../src/sim/units';

describe('units', () => {
  it('converts degrees and radians', () => {
    expect(toRad(180)).toBeCloseTo(Math.PI, 10);
    expect(toDeg(Math.PI)).toBeCloseTo(180, 10);
  });

  it('converts feet and nautical miles', () => {
    expect(nmToFt(1)).toBeCloseTo(6076.12, 2);
    expect(ftToNm(6076.12)).toBeCloseTo(1, 6);
  });

  it('converts knots to nm/second', () => {
    expect(knotsToNmPerSec(3600)).toBeCloseTo(1, 10);
  });

  it('wraps angles to [0,360)', () => {
    expect(wrapDeg(370)).toBeCloseTo(10, 10);
    expect(wrapDeg(-10)).toBeCloseTo(350, 10);
    expect(wrapDeg(0)).toBe(0);
  });

  it('wraps signed angles to (-180,180]', () => {
    expect(wrapDegSigned(190)).toBeCloseTo(-170, 10);
    expect(wrapDegSigned(-190)).toBeCloseTo(170, 10);
    expect(wrapDegSigned(45)).toBeCloseTo(45, 10);
  });

  it('clamps', () => {
    expect(clamp(5, 0, 10)).toBe(5);
    expect(clamp(-5, 0, 10)).toBe(0);
    expect(clamp(15, 0, 10)).toBe(10);
  });
});
