import { describe, it, expect } from 'vitest';
import { createWorld, step, view } from '../../src/sim/world';
import type { TrackFile } from '../../src/sim/radar/tracks';
import type { Allegiance, Vec3 } from '../../src/sim/types';
import { baseScenario, contact } from './fixtures';

const DT = 1 / 60;

function makeTrack(
  id: string,
  pos: Vec3,
  headingDeg: number,
  speedKn: number,
  closureKn: number,
  idState: Allegiance,
  designation: TrackFile['designation'],
  state: TrackFile['state'] = 'TRACKED',
): TrackFile {
  return {
    trackId: id,
    sourceAircraftId: id,
    state,
    estPos: { ...pos },
    estHeadingDeg: headingDeg,
    estSpeedKn: speedKn,
    estClosureKn: closureKn,
    idState,
    dlIdState: null,
    designation,
    lastUpdateTime: 0,
    quality: 1,
  };
}

describe('world engagement & defense (US3)', () => {
  it('commits a weapon in the WEZ and resolves the engagement', () => {
    const sc = baseScenario({
      contacts: [contact({ id: 'h1', position: { x: 0, y: 20, alt: 20000 }, headingDeg: 180, speedKn: 450 })],
    });
    const w = createWorld(sc, 3);
    w.radar.mode = 'TWS';
    w.radar.lsTrackId = 'h1';
    w.tracks.set('h1', makeTrack('h1', { x: 0, y: 20, alt: 20000 }, 180, 450, 450, 'HOSTILE', 'L_AND_S'));

    const launchEvents = step(w, DT, [{ kind: 'COMMIT_WEAPON' }]);
    const launched = launchEvents.find((e) => e.kind === 'WEAPON_LAUNCHED');
    expect(launched).toBeTruthy();
    const ownId = launched && launched.kind === 'WEAPON_LAUNCHED' ? launched.engagementId : '';

    let assessed = false;
    for (let i = 0; i < 2400 && !assessed; i++) {
      const evs = step(w, DT, []);
      if (evs.some((e) => e.kind === 'ENGAGEMENT_ASSESSED' && e.engagementId === ownId)) assessed = true;
    }
    expect(assessed).toBe(true);
  });

  it('fails a semi-active shot when STT support is dropped', () => {
    const sc = baseScenario({
      ownship: {
        position: { x: 0, y: 0, alt: 20000 },
        headingDeg: 0,
        speedKn: 0,
        loadout: [
          {
            id: 'aim7',
            name: 'AIM-7',
            guidance: 'SEMI_ACTIVE',
            rMaxRefNm: 25,
            rNeRefNm: 12,
            rMinNm: 3,
            supportRequirement: 'STT_TO_IMPACT',
            rounds: 4,
          },
        ],
      },
      contacts: [contact({ id: 'h1', position: { x: 0, y: 18, alt: 20000 }, headingDeg: 180, speedKn: 450 })],
    });
    const w = createWorld(sc, 4);
    w.radar.mode = 'STT';
    w.radar.lockedTrackId = 'h1';
    w.radar.lsTrackId = 'h1';
    w.ownship.weaponSelectedId = 'aim7';
    w.tracks.set('h1', makeTrack('h1', { x: 0, y: 18, alt: 20000 }, 180, 450, 450, 'HOSTILE', 'L_AND_S', 'STT'));

    const launch = step(w, DT, [{ kind: 'COMMIT_WEAPON' }]);
    expect(launch.some((e) => e.kind === 'WEAPON_LAUNCHED')).toBe(true);

    // Drop the lock — the semi-active missile should go stupid this very tick.
    const evs = step(w, DT, [{ kind: 'UNDESIGNATE' }]);
    expect(evs.some((e) => e.kind === 'ENGAGEMENT_ASSESSED' && e.result === 'MISS')).toBe(true);
  });

  it('hostiles shoot back; notching defeats the inbound missile', () => {
    const sc = baseScenario({
      contacts: [contact({ id: 'h1', position: { x: 0, y: 18, alt: 20000 }, headingDeg: 180, speedKn: 450 })],
    });
    const w = createWorld(sc, 6);

    const first = step(w, DT, []);
    expect(first.some((e) => e.kind === 'INCOMING_MISSILE')).toBe(true);

    let ownshipHit = false;
    for (let i = 0; i < 2400; i++) {
      const evs = step(w, DT, [{ kind: 'SET_MANEUVER', maneuver: 'NOTCH' }]);
      if (evs.some((e) => e.kind === 'OWNSHIP_HIT')) ownshipHit = true;
    }
    expect(ownshipHit).toBe(false);
    expect(view(w).ownship.alive).toBe(true);
  });

  it('ACM auto-acquires a close contact into STT', () => {
    const sc = baseScenario({
      contacts: [contact({ id: 'h1', position: { x: 0, y: 6, alt: 20000 }, headingDeg: 180, speedKn: 450 })],
    });
    const w = createWorld(sc, 7);
    const evs = step(w, DT, [{ kind: 'SET_MODE', mode: 'ACM_BORE' }]);
    expect(evs.some((e) => e.kind === 'LOCK_ACQUIRED')).toBe(true);
    expect(view(w).radar.mode).toBe('STT');
  });
});
