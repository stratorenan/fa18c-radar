import { describe, it, expect } from 'vitest';
import { createWorld, step, view } from '../../src/sim/world';
import { MAX_BRICKS_PER_CONTACT } from '../../src/sim/radar/modes';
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

describe('RWS ↔ STT lifecycle', () => {
  it('escalates the RWS L&S to STT on a second TDC depress', () => {
    const w = createWorld(rwsScenario(), 5);
    run(w, 12);
    designateC1(w); // 1st depress → soft L&S
    expect(view(w).radar.mode).toBe('RWS');
    designateC1(w); // 2nd depress on the L&S → STT
    const vm = view(w);
    expect(vm.radar.mode).toBe('STT');
    expect(w.radar.lockedTrackId).toBe('c1');
    expect(vm.tracks.find((t) => t.trackId === 'c1')?.state).toBe('STT');
  });

  it('SCS-right (LOCK_STT) locks STT on the RWS L&S', () => {
    const w = createWorld(rwsScenario(), 5);
    run(w, 12);
    designateC1(w); // soft L&S
    step(w, DT, [{ kind: 'LOCK_STT' }]); // SCS toward the radar
    expect(view(w).radar.mode).toBe('STT');
    expect(w.radar.lockedTrackId).toBe('c1');
  });

  it('undesignate breaks STT back to RWS (not TWS) with the L&S retained', () => {
    const w = createWorld(rwsScenario(), 5);
    run(w, 12);
    designateC1(w);
    designateC1(w); // → STT
    expect(view(w).radar.mode).toBe('STT');
    step(w, DT, [{ kind: 'UNDESIGNATE' }]); // break the lock
    const vm = view(w);
    expect(vm.radar.mode).toBe('RWS'); // returns to the originating search mode
    expect(w.radar.lockedTrackId).toBeNull();
    expect(vm.tracks.find((t) => t.trackId === 'c1')?.designation).toBe('L_AND_S');
  });

  it('undesignate in RWS (no lock) clears the soft L&S', () => {
    const w = createWorld(rwsScenario(), 5);
    run(w, 12);
    designateC1(w);
    expect(view(w).tracks.find((t) => t.designation === 'L_AND_S')?.trackId).toBe('c1');
    step(w, DT, [{ kind: 'UNDESIGNATE' }]);
    expect(view(w).tracks.find((t) => t.designation === 'L_AND_S')).toBeUndefined();
    expect(w.radar.lsTrackId).toBeNull();
  });
});

describe('RWS AACQ (auto-acquisition)', () => {
  it('SCS-right with no L&S auto-acquires the nearest boresight contact as the L&S', () => {
    const w = createWorld(rwsScenario(), 5);
    run(w, 12);
    step(w, DT, [{ kind: 'LOCK_STT' }]); // SCS-right, no prior L&S → AACQ
    const vm = view(w);
    expect(vm.radar.mode).toBe('RWS'); // AACQ soft-designates; STT is the next press
    expect(w.radar.lsTrackId).toBe('c1');
    expect(vm.tracks.find((t) => t.designation === 'L_AND_S')?.trackId).toBe('c1');
  });

  it('a second SCS-right after AACQ escalates to STT', () => {
    const w = createWorld(rwsScenario(), 5);
    run(w, 12);
    step(w, DT, [{ kind: 'LOCK_STT' }]); // AACQ → L&S
    step(w, DT, [{ kind: 'LOCK_STT' }]); // → STT
    expect(view(w).radar.mode).toBe('STT');
    expect(w.radar.lockedTrackId).toBe('c1');
  });

  it('AACQ picks the nearest contact within the boresight gate', () => {
    const sc = baseScenario({
      contacts: [
        contact({ id: 'far', position: { x: 0, y: 30, alt: 20000 }, headingDeg: 180, speedKn: 60 }),
        contact({ id: 'near', position: { x: 0, y: 15, alt: 20000 }, headingDeg: 180, speedKn: 60 }),
      ],
    });
    const w = createWorld(sc, 5);
    run(w, 14);
    step(w, DT, [{ kind: 'LOCK_STT' }]);
    expect(w.radar.lsTrackId).toBe('near');
  });
});

describe('RWS LTWS (latent track-while-scan)', () => {
  const twoContacts = () =>
    baseScenario({
      contacts: [
        contact({ id: 'near', position: { x: 0, y: 15, alt: 20000 }, headingDeg: 180, speedKn: 60 }),
        contact({ id: 'far', position: { x: 0, y: 30, alt: 20000 }, headingDeg: 180, speedKn: 60 }),
      ],
    });

  it('does not build trackfiles in RWS while LTWS is off (search only)', () => {
    const w = createWorld(twoContacts(), 5);
    run(w, 16);
    expect(view(w).rawReturns.length).toBeGreaterThan(0); // bricks still paint
    expect(view(w).tracks.length).toBe(0); // ...but no persistent tracks
  });

  it('builds latent SA trackfiles (with ranks) for all contacts when LTWS is on', () => {
    const w = createWorld(twoContacts(), 5);
    step(w, DT, [{ kind: 'TOGGLE_LTWS' }]);
    run(w, 16);
    const vm = view(w);
    expect(vm.radar.mode).toBe('RWS'); // still searching, tracks are latent
    expect(vm.radar.ltws).toBe(true);
    expect(vm.tracks.map((t) => t.trackId).sort()).toEqual(['far', 'near']);
    expect(vm.tracks.every((t) => t.rank !== null)).toBe(true); // ranked SA tracks
  });

  it('clears latent trackfiles when LTWS is switched back off', () => {
    const w = createWorld(twoContacts(), 5);
    step(w, DT, [{ kind: 'TOGGLE_LTWS' }]);
    run(w, 16);
    expect(view(w).tracks.length).toBe(2);
    step(w, DT, [{ kind: 'TOGGLE_LTWS' }]); // off → clear latent SA tracks
    expect(view(w).tracks.length).toBe(0);
  });
});

describe('RWS HI-PRF range ambiguity', () => {
  it('flags the TDC range readout as ambiguous in HI-PRF, resolved in MED/INTL', () => {
    const w = createWorld(rwsScenario(), 5);
    run(w, 12);
    step(w, DT, [{ kind: 'SET_CURSOR', rangeNm: 20, azimuthDeg: 0 }]);
    // Default INTL → range resolved.
    expect(view(w).radar.cursor.readout?.rangeAmbiguous).toBe(false);
    // INTL → HIGH: range becomes ambiguous (closure still known).
    step(w, DT, [{ kind: 'TOGGLE_PRF' }]);
    expect(view(w).radar.prf).toBe('HIGH');
    expect(view(w).radar.cursor.readout?.rangeAmbiguous).toBe(true);
    // HIGH → MED: range resolved again.
    step(w, DT, [{ kind: 'TOGGLE_PRF' }]);
    expect(view(w).radar.prf).toBe('MED');
    expect(view(w).radar.cursor.readout?.rangeAmbiguous).toBe(false);
  });

  it('resolves HI-PRF range ambiguity once the raw return becomes an L&S trackfile', () => {
    const w = createWorld(rwsScenario(), 5);
    run(w, 12);
    step(w, DT, [{ kind: 'SET_CURSOR', rangeNm: 20, azimuthDeg: 0 }, { kind: 'TOGGLE_PRF' }]);
    expect(view(w).radar.prf).toBe('HIGH');
    expect(view(w).radar.cursor.readout?.rangeAmbiguous).toBe(true);

    step(w, DT, [{ kind: 'DESIGNATE' }]);
    const vm = view(w);
    expect(vm.tracks.find((t) => t.designation === 'L_AND_S')?.trackId).toBe('c1');
    expect(vm.radar.cursor.readout?.rangeAmbiguous).toBe(false);
  });
});

describe('RWS Spotlight (SP)', () => {
  it('locks the scan center onto the TDC cursor while active', () => {
    const w = createWorld(rwsScenario(), 5);
    step(w, DT, [
      { kind: 'SET_CURSOR', rangeNm: 20, azimuthDeg: 40 },
      { kind: 'TOGGLE_SPOTLIGHT' },
    ]);
    run(w, 1);
    expect(view(w).radar.spotlight).toBe(true);
    expect(w.radar.scanCenterAzDeg).toBeCloseTo(40, 0);
  });

  it('exposes the narrow spotlight scan geometry to the renderer/view-model', () => {
    const w = createWorld(rwsScenario(), 5);
    step(w, DT, [{ kind: 'SET_CURSOR', rangeNm: 20, azimuthDeg: 0 }]);
    const normalVm = view(w);
    const normalFrame = normalVm.radar.frameTimeSec;
    const normalAltCoverage = normalVm.radar.cursor.altHiK - normalVm.radar.cursor.altLoK;
    step(w, DT, [
      { kind: 'TOGGLE_SPOTLIGHT' },
    ]);
    run(w, 1);
    const vm = view(w);
    expect(vm.radar.scanAzHalfWidthDeg).toBe(10);
    expect(vm.radar.frameTimeSec).toBeLessThan(normalFrame);
    expect(vm.radar.cursor.altHiK - vm.radar.cursor.altLoK).toBeLessThan(normalAltCoverage);
  });

  it('refreshes a local contact faster (more hits) than the wide scan', () => {
    const wide = createWorld(rwsScenario(), 5);
    run(wide, 3);
    const wideHits = view(wide).rawReturns.length;

    const spot = createWorld(rwsScenario(), 5);
    step(spot, DT, [
      { kind: 'SET_CURSOR', rangeNm: 20, azimuthDeg: 0 },
      { kind: 'TOGGLE_SPOTLIGHT' },
    ]);
    run(spot, 3);
    const spotHits = view(spot).rawReturns.length;

    expect(spotHits).toBeGreaterThan(wideHits);
  });

  describe('radar mode validation', () => {
    it('rejects a direct STT mode command without a designated target', () => {
      const w = createWorld(rwsScenario(), 5);
      const events = step(w, DT, [{ kind: 'SET_MODE', mode: 'STT' }]);
      expect(view(w).radar.mode).toBe('RWS');
      expect(w.radar.lockedTrackId).toBeNull();
      expect(events).toContainEqual({
        kind: 'WARNING',
        code: 'RADAR',
        message: 'STT requires a designated track',
      });
    });
  });
});

describe('RWS hit-history trail', () => {
  it('accumulates an aging, capped multi-hit trail for a repainted contact', () => {
    const w = createWorld(rwsScenario(), 5);
    // Narrow, fast scan → rapid repaints build a hit-history column.
    step(w, DT, [{ kind: 'SET_BARS', bars: 1 }, { kind: 'SET_AZ_WIDTH', halfWidthDeg: 10 }]);
    run(w, 3);
    const hits = view(w).rawReturns;
    expect(hits.length).toBeGreaterThan(1); // a trail, not a lone blip
    expect(hits.length).toBeLessThanOrEqual(MAX_BRICKS_PER_CONTACT); // capped history depth
    expect(hits.every((h) => h.freshness >= 0 && h.freshness <= 1)).toBe(true);
    expect(Math.max(...hits.map((h) => h.freshness))).toBeGreaterThan(0.8); // freshest hit is bright
  });
});
