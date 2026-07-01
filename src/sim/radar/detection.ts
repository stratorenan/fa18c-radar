/** Detection model: probability as a function of range, RCS, aspect, and PRF. Pure, DOM-free. */
import { toRad, clamp } from '../units';
import type { Rng } from '../rng';
import type { PrfMode } from '../types';

/**
 * PRF effect on the *effective* detection range (multiplies the reference range):
 * HI-PRF reaches farthest (nose-aspect / high-closure), MED-PRF trades range for
 * all-aspect coverage, and interleaved (INTL) is the neutral compromise baseline.
 * Unclassified approximation, tunable.
 */
function prfRangeMul(prf: PrfMode): number {
  switch (prf) {
    case 'HIGH':
      return 1.25;
    case 'MED':
      return 0.8;
    case 'INTL':
      return 1;
  }
}

/**
 * PRF-dependent aspect sensitivity (0..1), where aspect is 0 = hot/nose (high closure),
 * 90 = beam, 180 = cold/tail (low closure):
 * - INTL: symmetric mild beam penalty (baseline; hot = cold = 1.0, beam = 0.6).
 * - HI-PRF: high-closure biased — strong at the nose, weak at the beam, nearly blind at
 *   the cold tail (its Doppler falls in the clutter notch).
 * - MED-PRF: all-aspect — only a light beam penalty.
 */
function prfAspectFactor(prf: PrfMode, aspectDeg: number): number {
  const cos = Math.cos(toRad(aspectDeg)); // +1 hot .. -1 cold
  switch (prf) {
    case 'HIGH':
      return clamp(0.5 + 0.5 * cos, 0.08, 1); // hot 1.0, beam 0.5, cold ~0.08
    case 'MED':
      return 0.8 + 0.2 * Math.abs(cos); // beam 0.8, hot/cold 1.0
    case 'INTL':
      return 0.6 + 0.4 * Math.abs(cos); // beam 0.6, hot/cold 1.0 (legacy baseline)
  }
}

/**
 * Probability a contact is detected on a single paint, given slant range, the contact's
 * reference detection range, aspect (0 = hot, 90 = beam, 180 = cold), and the selected
 * PRF. Defaults to interleaved (INTL), which reproduces the prior PRF-agnostic baseline.
 * Unclassified approximation, tunable per scenario.
 */
export function detectionProbability(
  rangeNm: number,
  detectionRangeNm: number,
  aspectDeg: number,
  prf: PrfMode = 'INTL',
): number {
  const effRangeNm = detectionRangeNm * prfRangeMul(prf);
  if (rangeNm >= effRangeNm) return 0;
  const base = 1 - rangeNm / effRangeNm; // 0..1, stronger when closer
  const aspectFactor = prfAspectFactor(prf, aspectDeg);
  return clamp(base * aspectFactor * 1.3, 0, 0.97);
}

export const rollDetection = (rng: Rng, probability: number): boolean => rng() < probability;
