import { describe, it, expect } from 'vitest';
import { createWorld, step, view } from '../../src/sim/world';
import { baseScenario, contact } from './fixtures';

const DT = 1 / 60;

function runFor(world: ReturnType<typeof createWorld>, seconds: number): void {
  const steps = Math.round(seconds / DT);
  for (let i = 0; i < steps; i++) step(world, DT, []);
}

describe('world tracking & identification (US2)', () => {
  it('builds a TWS track, designates L&S, identifies, then locks STT', () => {
    const sc = baseScenario({
      contacts: [
        contact({
          position: { x: 0, y: 20, alt: 20000 },
          headingDeg: 180, // closing on ownship → non-notched
          speedKn: 400,
          behaviorId: 'transit',
          allegiance: 'HOSTILE',
          iffResponds: false,
        }),
      ],
    });
    const w = createWorld(sc, 5);

    // Switch to TWS and let a track form.
    step(w, DT, [{ kind: 'SET_MODE', mode: 'TWS' }]);
    runFor(w, 12);

    const tracks = view(w).tracks;
    expect(tracks.length).toBeGreaterThan(0);
    const t = tracks[0];
    expect(t.idState).toBe('UNKNOWN');

    // Designate as Launch & Steering.
    step(w, DT, [
      { kind: 'SET_CURSOR', rangeNm: t.rangeNm, azimuthDeg: t.azimuthDeg },
      { kind: 'DESIGNATE' },
    ]);
    expect(view(w).tracks.find((x) => x.trackId === t.trackId)?.designation).toBe('L_AND_S');

    // Interrogate → resolves to HOSTILE.
    const idEvents = step(w, DT, [{ kind: 'INTERROGATE_IFF' }]);
    expect(idEvents.some((e) => e.kind === 'ID_RESOLVED')).toBe(true);
    expect(view(w).tracks.find((x) => x.trackId === t.trackId)?.idState).toBe('HOSTILE');

    // Designate again on the L&S → STT lock.
    const lockEvents = step(w, DT, [{ kind: 'DESIGNATE' }]);
    expect(lockEvents.some((e) => e.kind === 'LOCK_ACQUIRED')).toBe(true);
    expect(view(w).radar.mode).toBe('STT');
    expect(view(w).tracks.find((x) => x.trackId === t.trackId)?.state).toBe('STT');

    // Undesignate breaks the lock back to TWS.
    const breakEvents = step(w, DT, [{ kind: 'UNDESIGNATE' }]);
    expect(breakEvents.some((e) => e.kind === 'LOCK_LOST')).toBe(true);
    expect(view(w).radar.mode).toBe('TWS');
  });

  it('does not build tracks while in RWS (search only)', () => {
    const sc = baseScenario({
      contacts: [
        contact({ position: { x: 0, y: 20, alt: 20000 }, headingDeg: 180, speedKn: 400 }),
      ],
    });
    const w = createWorld(sc, 5);
    runFor(w, 12); // stays in default RWS
    expect(view(w).tracks.length).toBe(0);
    expect(view(w).rawReturns.length).toBeGreaterThan(0);
  });
});
