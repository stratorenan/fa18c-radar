import { describe, it, expect } from 'vitest';
import { computeWez } from '../../src/sim/weapons/wez';
import type { WeaponState } from '../../src/sim/weapons/weapon';

const aim120: WeaponState = {
  id: 'aim120',
  name: 'AIM-120',
  guidance: 'ACTIVE',
  rMaxRefNm: 30,
  rNeRefNm: 15,
  rMinNm: 2,
  supportRequirement: 'NONE',
  rounds: 6,
};

describe('weapon-employment zone', () => {
  it('shows the shoot cue inside [rMin, rMax]', () => {
    const w = computeWez(aim120, 20, 700);
    expect(w.shootCue).toBe(true);
    expect(w.breakX).toBe(false);
  });

  it('shows break-X inside minimum range', () => {
    const w = computeWez(aim120, 1, 700);
    expect(w.breakX).toBe(true);
    expect(w.shootCue).toBe(false);
  });

  it('withholds the shoot cue beyond Rmax', () => {
    const w = computeWez(aim120, 40, 700);
    expect(w.shootCue).toBe(false);
  });

  it('extends Rmax with higher closure (hotter geometry)', () => {
    const hot = computeWez(aim120, 20, 1400).rMaxNm;
    const slow = computeWez(aim120, 20, 0).rMaxNm;
    expect(hot).toBeGreaterThan(slow);
  });

  it('places Raero beyond Rmax and flags the no-escape (SHOOT) zone', () => {
    const far = computeWez(aim120, 28, 700); // inside Rmax(30), outside Rne(15)
    expect(far.rAeroNm).toBeGreaterThan(far.rMaxNm);
    expect(far.shootCue).toBe(true); // IN RNG
    expect(far.inNoEscape).toBe(false);
    const close = computeWez(aim120, 10, 700); // inside Rne(15)
    expect(close.inNoEscape).toBe(true);
  });
});
