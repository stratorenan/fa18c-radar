import { describe, it, expect } from 'vitest';
import { createWorld, step, view } from '../../src/sim/world';
import { clampFrame, frameTimeSec } from '../../src/sim/radar/scan';
import { BAR_COUNTS, AZ_HALF_WIDTHS } from '../../src/sim/radar/modes';
import { TWS_MAX_FRAME_SEC, MAX_TRACKFILES } from '../../src/sim/radar/tracks';
import { baseScenario, contact } from './fixtures';

const DT = 1 / 60;
const run = (w: ReturnType<typeof createWorld>, s: number): void => {
  for (let i = 0; i < Math.round(s / DT); i++) step(w, DT, []);
};

describe('TWS scan-frame enforcement', () => {
  it('clampFrame keeps a frame within budget by trimming bars then az', () => {
    const c = clampFrame({ bars: 4, azHalfWidthDeg: 70 }, TWS_MAX_FRAME_SEC, BAR_COUNTS, AZ_HALF_WIDTHS);
    expect(frameTimeSec(c)).toBeLessThanOrEqual(TWS_MAX_FRAME_SEC);
  });

  it('entering TWS clamps the scan volume to <=3s frame time', () => {
    const w = createWorld(baseScenario(), 5);
    step(w, DT, [{ kind: 'SET_MODE', mode: 'TWS' }]);
    expect(view(w).radar.frameTimeSec).toBeLessThanOrEqual(TWS_MAX_FRAME_SEC);
  });
});

describe('TWS trackfile capacity', () => {
  it('never exceeds 10 simultaneous tracks', () => {
    const contacts = Array.from({ length: 14 }, (_, i) =>
      contact({
        id: `h${i}`,
        position: { x: i * 2 - 14, y: 18, alt: 20000 },
        headingDeg: 180,
        speedKn: 420,
      }),
    );
    const w = createWorld(baseScenario({ contacts }), 7);
    step(w, DT, [{ kind: 'SET_MODE', mode: 'TWS' }]);
    run(w, 14);
    expect(view(w).tracks.length).toBeLessThanOrEqual(MAX_TRACKFILES);
  });
});

describe('DT2 secondary designation', () => {
  it('designates L&S and DT2 on separate tracks', () => {
    const w = createWorld(
      baseScenario({
        contacts: [
          contact({ id: 'a', position: { x: -8, y: 18, alt: 20000 }, headingDeg: 180, speedKn: 400 }),
          contact({ id: 'b', position: { x: 8, y: 18, alt: 20000 }, headingDeg: 180, speedKn: 400 }),
        ],
      }),
      5,
    );
    step(w, DT, [{ kind: 'SET_MODE', mode: 'TWS' }]);
    run(w, 12);
    const ts = view(w).tracks;
    const a = ts.find((t) => t.trackId === 'a')!;
    const b = ts.find((t) => t.trackId === 'b')!;
    step(w, DT, [{ kind: 'SET_CURSOR', rangeNm: a.rangeNm, azimuthDeg: a.azimuthDeg }, { kind: 'DESIGNATE' }]);
    step(w, DT, [{ kind: 'SET_CURSOR', rangeNm: b.rangeNm, azimuthDeg: b.azimuthDeg }, { kind: 'SET_DT2' }]);
    const after = view(w).tracks;
    expect(after.find((t) => t.trackId === 'a')?.designation).toBe('L_AND_S');
    expect(after.find((t) => t.trackId === 'b')?.designation).toBe('DT');
  });
});

describe('HITS raw-return toggle', () => {
  it('hides bricks when toggled off and restores them when on', () => {
    const w = createWorld(
      baseScenario({ contacts: [contact({ position: { x: 0, y: 20, alt: 20000 }, headingDeg: 180, speedKn: 400 })] }),
      5,
    );
    run(w, 12);
    expect(view(w).rawReturns.length).toBeGreaterThan(0);
    step(w, DT, [{ kind: 'TOGGLE_HITS' }]);
    expect(view(w).rawReturns.length).toBe(0);
    step(w, DT, [{ kind: 'TOGGLE_HITS' }]);
    run(w, 1);
    expect(view(w).rawReturns.length).toBeGreaterThan(0);
  });
});

describe('MAN azimuth scan recentering (click empty space)', () => {
  it('recenters the scan on the cursor azimuth in MAN when narrowed, ignores in AUTO', () => {
    const w = createWorld(baseScenario(), 5);
    // Narrow the scan so there is gimbal room to offset the centre.
    step(w, DT, [{ kind: 'SET_AZ_WIDTH', halfWidthDeg: 20 }]);

    // Click empty space at +30° azimuth → scan recenters there (clamped).
    step(w, DT, [
      { kind: 'SET_CURSOR', rangeNm: 20, azimuthDeg: 30 },
      { kind: 'DESIGNATE' },
    ]);
    expect(view(w).radar.scanCenterAzDeg).toBeCloseTo(30, 6);

    // Switch to AUTO: empty-space clicks no longer move the centre.
    step(w, DT, [{ kind: 'TOGGLE_SCAN_CENTER' }]); // MAN → AUTO
    const before = view(w).radar.scanCenterAzDeg;
    step(w, DT, [
      { kind: 'SET_CURSOR', rangeNm: 20, azimuthDeg: -25 },
      { kind: 'DESIGNATE' },
    ]);
    expect(view(w).radar.scanCenterAzDeg).toBe(before);
  });

  it('clamps the manual scan centre to the gimbal (no offset at full width)', () => {
    const w = createWorld(baseScenario(), 5); // default full width (±70)
    step(w, DT, [
      { kind: 'SET_CURSOR', rangeNm: 20, azimuthDeg: 60 },
      { kind: 'DESIGNATE' },
    ]);
    // At full width there is no room to offset, so the centre stays at boresight.
    expect(view(w).radar.scanCenterAzDeg).toBe(0);
  });
});

describe('TWS threat ranking & targeting controls', () => {
  function twoHostiles(): ReturnType<typeof createWorld> {
    const w = createWorld(
      baseScenario({
        contacts: [
          contact({ id: 'near', position: { x: -5, y: 14, alt: 20000 }, headingDeg: 180, speedKn: 450 }),
          contact({ id: 'far', position: { x: 5, y: 20, alt: 20000 }, headingDeg: 180, speedKn: 450 }),
        ],
      }),
      9,
    );
    step(w, DT, [{ kind: 'SET_MODE', mode: 'TWS' }]);
    run(w, 12);
    return w;
  }
  const rankOf = (w: ReturnType<typeof createWorld>, id: string): number | null =>
    view(w).tracks.find((t) => t.trackId === id)?.rank ?? null;
  const desigOf = (w: ReturnType<typeof createWorld>, id: string): string | undefined =>
    view(w).tracks.find((t) => t.trackId === id)?.designation;
  const cursorOn = (w: ReturnType<typeof createWorld>, id: string) => {
    const t = view(w).tracks.find((x) => x.trackId === id)!;
    return { kind: 'SET_CURSOR', rangeNm: t.rangeNm, azimuthDeg: t.azimuthDeg } as const;
  };

  it('ranks the closer threat as Rank 1', () => {
    const w = twoHostiles();
    expect(rankOf(w, 'near')).toBe(1);
    expect(rankOf(w, 'far')).toBe(2);
  });

  it('Undesignate with no L&S designates the Rank 1 track', () => {
    const w = twoHostiles();
    step(w, DT, [{ kind: 'UNDESIGNATE' }]);
    expect(desigOf(w, 'near')).toBe('L_AND_S');
  });

  it('Undesignate steps the L&S through threat-ranked tracks (no DT2)', () => {
    const w = twoHostiles();
    step(w, DT, [{ kind: 'UNDESIGNATE' }]); // near = L&S (rank 1)
    step(w, DT, [{ kind: 'UNDESIGNATE' }]); // step → far
    expect(desigOf(w, 'far')).toBe('L_AND_S');
    expect(desigOf(w, 'near')).toBe('NONE');
  });

  it('TDC designates a second track as DT2 when an L&S exists', () => {
    const w = twoHostiles();
    step(w, DT, [cursorOn(w, 'near'), { kind: 'DESIGNATE' }]);
    step(w, DT, [cursorOn(w, 'far'), { kind: 'DESIGNATE' }]);
    expect(desigOf(w, 'near')).toBe('L_AND_S');
    expect(desigOf(w, 'far')).toBe('DT');
  });

  it('Undesignate swaps L&S ↔ DT2 when a DT2 exists', () => {
    const w = twoHostiles();
    step(w, DT, [cursorOn(w, 'near'), { kind: 'DESIGNATE' }]);
    step(w, DT, [cursorOn(w, 'far'), { kind: 'DESIGNATE' }]);
    step(w, DT, [{ kind: 'UNDESIGNATE' }]); // swap
    expect(desigOf(w, 'far')).toBe('L_AND_S');
    expect(desigOf(w, 'near')).toBe('DT');
  });

  it('TDC depress on the DT2 promotes it to L&S', () => {
    const w = twoHostiles();
    step(w, DT, [cursorOn(w, 'near'), { kind: 'DESIGNATE' }]);
    step(w, DT, [cursorOn(w, 'far'), { kind: 'DESIGNATE' }]); // far → DT2
    step(w, DT, [{ kind: 'DESIGNATE' }]); // cursor still on far (DT2) → promote
    expect(desigOf(w, 'far')).toBe('L_AND_S');
  });

  it('SCS toward radar (LOCK_STT) locks STT on the L&S', () => {
    const w = twoHostiles();
    step(w, DT, [{ kind: 'UNDESIGNATE' }]); // L&S = near
    const evs = step(w, DT, [{ kind: 'LOCK_STT' }]);
    expect(evs.some((e) => e.kind === 'LOCK_ACQUIRED')).toBe(true);
    expect(view(w).radar.mode).toBe('STT');
    expect(view(w).tracks.find((t) => t.trackId === 'near')?.state).toBe('STT');
  });
});

describe('MSI datalink identity', () => {
  it('supplies off-board identity before own-sensor IFF when datalink is on', () => {
    const w = createWorld(
      baseScenario({
        datalink: true,
        contacts: [
          contact({ id: 'h1', allegiance: 'HOSTILE', position: { x: 0, y: 18, alt: 20000 }, headingDeg: 180, speedKn: 450 }),
        ],
      }),
      5,
    );
    step(w, DT, [{ kind: 'SET_MODE', mode: 'TWS' }]);
    run(w, 12);
    const t = view(w).tracks.find((x) => x.trackId === 'h1')!;
    expect(t.idState).toBe('UNKNOWN'); // own sensor has not ID'd it yet
    expect(t.dlIdState).toBe('HOSTILE'); // datalink picture already has it
  });

  it('has no datalink identity when datalink is off (default)', () => {
    const w = createWorld(
      baseScenario({
        contacts: [
          contact({ id: 'h1', allegiance: 'HOSTILE', position: { x: 0, y: 18, alt: 20000 }, headingDeg: 180, speedKn: 450 }),
        ],
      }),
      5,
    );
    step(w, DT, [{ kind: 'SET_MODE', mode: 'TWS' }]);
    run(w, 12);
    const t = view(w).tracks.find((x) => x.trackId === 'h1')!;
    expect(t.dlIdState).toBeNull();
  });

  it('ranks a datalink-confirmed friendly below a hostile even when it is closer', () => {
    const w = createWorld(
      baseScenario({
        datalink: true,
        contacts: [
          contact({ id: 'fr', allegiance: 'FRIEND', iffResponds: true, position: { x: -4, y: 14, alt: 20000 }, headingDeg: 180, speedKn: 450 }),
          contact({ id: 'ho', allegiance: 'HOSTILE', iffResponds: false, position: { x: 4, y: 22, alt: 20000 }, headingDeg: 180, speedKn: 450 }),
        ],
      }),
      5,
    );
    step(w, DT, [{ kind: 'SET_MODE', mode: 'TWS' }]);
    run(w, 12);
    const fr = view(w).tracks.find((t) => t.trackId === 'fr')!;
    const ho = view(w).tracks.find((t) => t.trackId === 'ho')!;
    expect(ho.rank).toBe(1); // hostile is the top threat
    expect(fr.rank ?? 99).toBeGreaterThan(ho.rank!); // friendly ranks lower despite being closer
  });

  it('maintains an out-of-scan contact via datalink (display-only; own radar never detects it)', () => {
    const w = createWorld(
      baseScenario({
        datalink: true,
        // Beyond the ±70 azimuth gimbal — the radar can never paint it.
        contacts: [contact({ id: 'flank', allegiance: 'HOSTILE', position: { x: -34, y: 8, alt: 20000 } })],
      }),
      5,
    );
    step(w, DT, [{ kind: 'SET_MODE', mode: 'TWS' }]);
    run(w, 6);
    const t = view(w).tracks.find((x) => x.trackId === 'flank');
    expect(t).toBeTruthy(); // datalink shows it
    expect(t!.dlIdState).toBe('HOSTILE');
    expect(t!.dlOnly).toBe(true); // own radar never detected it
    expect(w.detected.has('flank')).toBe(false); // detection objective unaffected
  });

  it('without datalink, an out-of-scan contact never appears', () => {
    const w = createWorld(
      baseScenario({
        contacts: [contact({ id: 'flank', allegiance: 'HOSTILE', position: { x: -34, y: 8, alt: 20000 } })],
      }),
      5,
    );
    step(w, DT, [{ kind: 'SET_MODE', mode: 'TWS' }]);
    run(w, 6);
    expect(view(w).tracks.find((x) => x.trackId === 'flank')).toBeUndefined();
  });

  it('datalink shows a notched (zero-closure) contact the radar cannot track', () => {
    const w = createWorld(
      baseScenario({
        datalink: true,
        // In coverage but stationary vs a stationary ownship → Doppler-notched.
        contacts: [contact({ id: 'beam', allegiance: 'HOSTILE', position: { x: 10, y: 20, alt: 20000 } })],
      }),
      5,
    );
    step(w, DT, [{ kind: 'SET_MODE', mode: 'TWS' }]);
    run(w, 8);
    expect(view(w).tracks.find((x) => x.trackId === 'beam')).toBeTruthy();
  });

  it('does not count a notched TWS contact as own-radar detected', () => {
    const w = createWorld(
      baseScenario({
        contacts: [contact({ id: 'beam', allegiance: 'HOSTILE', position: { x: 10, y: 20, alt: 20000 } })],
      }),
      5,
    );
    step(w, DT, [{ kind: 'SET_MODE', mode: 'TWS' }]);
    run(w, 8);
    expect(view(w).tracks.find((x) => x.trackId === 'beam')).toBeUndefined();
    expect(w.detected.has('beam')).toBe(false);
  });
});
