import { describe, it, expect } from 'vitest';
import { createWorld, step, view } from '../../src/sim/world';
import { baseScenario, contact } from './fixtures';

const DT = 1 / 60;
const run = (w: ReturnType<typeof createWorld>, s: number): void => {
  for (let i = 0; i < Math.round(s / DT); i++) step(w, DT, []);
};

// A slow closing contact stays near 20 nm (inside the TDC gate) and out of the Doppler
// notch, so it paints RWS bricks that can be designated deterministically.
const rwsScenario = () =>
  baseScenario({
    contacts: [
      contact({ id: 'c1', position: { x: 0, y: 20, alt: 20000 }, headingDeg: 180, speedKn: 60 }),
    ],
  });

const designateC1 = (w: ReturnType<typeof createWorld>): void => {
  step(w, DT, [{ kind: 'SET_CURSOR', rangeNm: 20, azimuthDeg: 0 }, { kind: 'DESIGNATE' }]);
};

describe('RWS L&S soft designation', () => {
  it('TDC-designates a search contact as an L&S trackfile without leaving RWS', () => {
    const w = createWorld(rwsScenario(), 5);
    run(w, 12); // paint the contact in RWS
    expect(view(w).rawReturns.length).toBeGreaterThan(0);

    designateC1(w);

    const vm = view(w);
    expect(vm.radar.mode).toBe('RWS'); // soft designation — NOT a straight STT lock
    expect(w.radar.lockedTrackId).toBeNull();
    const ls = vm.tracks.find((t) => t.designation === 'L_AND_S');
    expect(ls?.trackId).toBe('c1');
  });

  it('maintains the RWS L&S trackfile while searching (survives past the drop time)', () => {
    const w = createWorld(rwsScenario(), 5);
    run(w, 12);
    designateC1(w);
    run(w, 12); // > DROP_TIME_SEC (10s): survives only if the L&S is being refreshed
    const ls = view(w).tracks.find((t) => t.designation === 'L_AND_S');
    expect(ls).toBeDefined();
    expect(ls?.trackId).toBe('c1');
  });

  it('computes an AIM-120 launch zone (DLZ/WEZ) against the RWS L&S', () => {
    const w = createWorld(rwsScenario(), 5);
    run(w, 12);
    designateC1(w);
    // AIM-120 is the default-selected weapon; the L&S drives the launch zone in RWS.
    expect(view(w).wez).not.toBeNull();
  });
});
