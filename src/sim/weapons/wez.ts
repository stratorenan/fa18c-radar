/** Weapon-employment zone (WEZ) + shoot/break-X cues. Pure, DOM-free, unclassified approximation. */
import { clamp } from '../units';
import type { WeaponState } from './weapon';

export interface Wez {
  rMaxNm: number;
  rNeNm: number;
  rMinNm: number;
  shootCue: boolean;
  breakX: boolean;
}

/**
 * Scale the reference ranges by closure (a proxy for aspect/geometry): a fast head-on
 * closure extends Rmax/Rne; a slow or opening geometry shrinks them.
 */
export function computeWez(weapon: WeaponState, rangeNm: number, closureKn: number): Wez {
  const cf = clamp(0.45 + 0.55 * (closureKn / 700), 0.45, 1.25);
  const neF = clamp(0.5 + 0.5 * (closureKn / 700), 0.4, 1.1);
  const rMaxNm = weapon.rMaxRefNm * cf;
  const rNeNm = weapon.rNeRefNm * neF;
  const rMinNm = weapon.rMinNm;
  return {
    rMaxNm,
    rNeNm,
    rMinNm,
    shootCue: rangeNm >= rMinNm && rangeNm <= rMaxNm,
    breakX: rangeNm < rMinNm,
  };
}
