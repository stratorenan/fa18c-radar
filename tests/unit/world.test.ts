import { describe, it, expect } from 'vitest';
import { createWorld, step, view } from '../../src/sim/world';
import type { SimEvent } from '../../src/sim/types';
import { baseScenario, contact } from './fixtures';

const DT = 1 / 60;

function run(world: ReturnType<typeof createWorld>, seconds: number): SimEvent[] {
  const events: SimEvent[] = [];
  const steps = Math.round(seconds / DT);
  for (let i = 0; i < steps; i++) events.push(...step(world, DT, []));
  return events;
}

describe('world detection (US1)', () => {
  it('detects a contact inside the scan volume and emits CONTACT_DETECTED', () => {
    const sc = baseScenario({
      contacts: [contact({ position: { x: 0, y: 20, alt: 20000 }, headingDeg: 180, speedKn: 400 })],
    });
    const w = createWorld(sc, 123);
    const events = run(w, 12); // a couple of full frames
    expect(events.some((e) => e.kind === 'CONTACT_DETECTED')).toBe(true);
    expect(view(w).rawReturns.length).toBeGreaterThan(0);
  });

  it('notches a zero-closure contact out of the RWS returns (no bricks when notching)', () => {
    // Stationary contact vs stationary ownship → ~0 closure → falls in the Doppler notch,
    // so it paints no search bricks even though it is inside the scan volume.
    const sc = baseScenario({ contacts: [contact({ position: { x: 0, y: 20, alt: 20000 } })] });
    const w = createWorld(sc, 123);
    const events = run(w, 12);
    expect(events.some((e) => e.kind === 'CONTACT_DETECTED')).toBe(false);
    expect(w.detected.has('c1')).toBe(false);
    expect(view(w).rawReturns.length).toBe(0);
  });

  it('does not detect a contact beyond the range scale', () => {
    // range scale defaults to 40nm; contact at 100nm
    const sc = baseScenario({ contacts: [contact({ position: { x: 0, y: 100, alt: 20000 } })] });
    const w = createWorld(sc, 123);
    const events = run(w, 12);
    expect(events.some((e) => e.kind === 'CONTACT_DETECTED')).toBe(false);
    expect(view(w).rawReturns.length).toBe(0);
  });

  it('does not detect a contact outside the azimuth scan', () => {
    // ~72° relative bearing, beyond the ±70° default scan
    const sc = baseScenario({ contacts: [contact({ position: { x: 30, y: 10, alt: 20000 } })] });
    const w = createWorld(sc, 123);
    run(w, 12);
    expect(view(w).rawReturns.length).toBe(0);
  });

  it("reads out the cursored contact's range/bearing/altitude", () => {
    // Modest closing speed keeps range ~20 nm while staying out of the Doppler notch.
    const sc = baseScenario({
      contacts: [contact({ position: { x: 0, y: 20, alt: 20000 }, headingDeg: 180, speedKn: 60 })],
    });
    const w = createWorld(sc, 123);
    run(w, 12);
    // place the TDC cursor over the contact (range ~20, az 0)
    w.radar.cursor.rangeNm = 20;
    w.radar.cursor.azimuthDeg = 0;
    const readout = view(w).radar.cursor.readout;
    expect(readout).not.toBeNull();
    expect(readout!.rangeNm).toBeCloseTo(20, 0);
    expect(readout!.altFt).toBe(20000);
  });
});
