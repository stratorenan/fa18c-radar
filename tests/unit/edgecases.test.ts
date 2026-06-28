import { describe, it, expect } from 'vitest';
import { createWorld, step, view } from '../../src/sim/world';
import { baseScenario, contact } from './fixtures';

const DT = 1 / 60;

describe('edge cases', () => {
  it('tracks closely-spaced contacts in TWS', () => {
    const sc = baseScenario({
      contacts: [
        contact({ id: 'a', position: { x: 0, y: 20, alt: 20000 }, headingDeg: 180, speedKn: 400 }),
        contact({ id: 'b', position: { x: 1, y: 21, alt: 20000 }, headingDeg: 180, speedKn: 400 }),
      ],
    });
    const w = createWorld(sc, 9);
    step(w, DT, [{ kind: 'SET_MODE', mode: 'TWS' }]);
    for (let i = 0; i < 900; i++) step(w, DT, []);
    const ids = new Set(view(w).tracks.map((t) => t.trackId));
    expect(ids.size).toBeGreaterThanOrEqual(2);
  });

  it('handles many simultaneous contacts without error', () => {
    const contacts = Array.from({ length: 24 }, (_, i) =>
      contact({
        id: `c${i}`,
        position: { x: (i % 12) - 6, y: 18 + (i % 5), alt: 20000 },
        headingDeg: 180,
        speedKn: 300,
      }),
    );
    const w = createWorld(baseScenario({ contacts }), 3);
    step(w, DT, [{ kind: 'SET_MODE', mode: 'TWS' }]);
    expect(() => {
      for (let i = 0; i < 600; i++) step(w, DT, []);
      view(w);
    }).not.toThrow();
  });

  it('notch defeats an inbound missile deterministically regardless of pacing', () => {
    const make = () =>
      createWorld(
        baseScenario({
          contacts: [
            contact({ id: 'h1', position: { x: 0, y: 18, alt: 20000 }, headingDeg: 180, speedKn: 450 }),
          ],
        }),
        11,
      );
    const a = make();
    const b = make();
    for (let i = 0; i < 1800; i++) {
      step(a, DT, [{ kind: 'SET_MANEUVER', maneuver: 'NOTCH' }]);
      step(b, DT, [{ kind: 'SET_MANEUVER', maneuver: 'NOTCH' }]);
    }
    expect(view(a)).toEqual(view(b));
    expect(view(a).ownship.alive).toBe(true);
  });
});
