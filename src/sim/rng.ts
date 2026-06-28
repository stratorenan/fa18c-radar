/**
 * Seeded deterministic PRNG (mulberry32). Lives in the sim core so the DOM-free
 * world can build it from a seed at createWorld() — preserving reproducibility.
 */

export type Rng = () => number; // returns a float in [0, 1)

export function makeRng(seed: number): Rng {
  let a = seed >>> 0;
  return function next(): number {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Uniform float in [lo, hi). */
export const rngRange = (rng: Rng, lo: number, hi: number): number => lo + (hi - lo) * rng();
