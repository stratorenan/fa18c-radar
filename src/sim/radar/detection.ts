/** Detection model: probability as a function of range, RCS, and aspect. Pure, DOM-free. */
import { toRad, clamp } from '../units';
import type { Rng } from '../rng';

/**
 * Probability a contact is detected on a single paint, given slant range, the contact's
 * reference detection range, and aspect (0 = hot, 90 = beam, 180 = cold). Beam aspect is
 * harder to detect (lower closure). Unclassified approximation, tunable per scenario.
 */
export function detectionProbability(
  rangeNm: number,
  detectionRangeNm: number,
  aspectDeg: number,
): number {
  if (rangeNm >= detectionRangeNm) return 0;
  const base = 1 - rangeNm / detectionRangeNm; // 0..1, stronger when closer
  const aspectFactor = 0.6 + 0.4 * Math.abs(Math.cos(toRad(aspectDeg))); // beam (90) → 0.6
  return clamp(base * aspectFactor * 1.3, 0, 0.97);
}

export const rollDetection = (rng: Rng, probability: number): boolean => rng() < probability;
