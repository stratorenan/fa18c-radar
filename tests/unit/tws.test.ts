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
    const c = clampFrame({ bars: 4, azHalfWidthDeg: 60 }, TWS_MAX_FRAME_SEC, BAR_COUNTS, AZ_HALF_WIDTHS);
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
