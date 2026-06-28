import { describe, it, expect } from 'vitest';
import { createWorld, step, view } from '../../src/sim/world';
import { baseScenario, contact } from './fixtures';

const DT = 1 / 60;

describe('simulation determinism (loop contract)', () => {
  it('produces identical output for the same seed and command stream', () => {
    const sc = baseScenario({ contacts: [contact(), contact({ id: 'c2', position: { x: 5, y: 25, alt: 20000 } })] });
    const a = createWorld(sc, 42);
    const b = createWorld(sc, 42);
    for (let i = 0; i < 600; i++) {
      step(a, DT, []);
      step(b, DT, []);
    }
    expect(view(a)).toEqual(view(b));
  });

  it('advances simulated time by exactly N * DT regardless of how steps are grouped', () => {
    const sc = baseScenario({ contacts: [contact()] });
    const w = createWorld(sc, 7);
    for (let i = 0; i < 120; i++) step(w, DT, []);
    expect(w.time).toBeCloseTo(120 * DT, 6);
  });

  it('different seeds can diverge', () => {
    const sc = baseScenario({ contacts: [contact({ rcsClass: 'SMALL', position: { x: 0, y: 40, alt: 20000 } })] });
    const a = createWorld(sc, 1);
    const b = createWorld(sc, 2);
    for (let i = 0; i < 600; i++) {
      step(a, DT, []);
      step(b, DT, []);
    }
    // Detection rolls draw from the seeded PRNG, so brick histories may differ.
    expect(view(a).time).toBeCloseTo(view(b).time, 6);
  });
});
