import { describe, expect, it } from 'vitest';
import { tutorialHint } from '../../src/ui/tutorial';
import type { ViewModel } from '../../src/sim/types';

function vm(overrides: Partial<ViewModel> = {}): ViewModel {
  return {
    time: 0,
    radar: {
      mode: 'RWS',
      rangeScaleNm: 40,
      azHalfWidthDeg: 70,
      bars: 4,
      antennaElevDeg: 0,
      cursor: { rangeNm: 20, azimuthDeg: 0, readout: null, altHiK: 30, altLoK: 10 },
      scanAzimuthDeg: 0,
      scanAzHalfWidthDeg: 70,
      scanCenterAzDeg: 0,
      scanCentering: 'MAN',
      frameTimeSec: 8,
      showBricks: true,
      prf: 'INTL',
      ltws: false,
      spotlight: false,
    },
    rawReturns: [],
    tracks: [],
    wez: null,
    dt2Wez: null,
    rwr: [],
    incoming: [],
    engagements: [],
    ownship: {
      headingDeg: 0,
      speedKn: 420,
      defending: false,
      weaponSelectedId: 'aim120',
      weaponLabel: 'AIM-120',
      alive: true,
    },
    objectives: [],
    ...overrides,
  };
}

describe('scenario tutorial guidance', () => {
  it('starts Scan Management by telling the trainee to extend to 80 NM', () => {
    expect(tutorialHint(vm(), 'scan-management')).toContain('80 NM');
  });

  it('guides Sort & Identify into TWS or LTWS before interrogation', () => {
    expect(tutorialHint(vm(), 'sort-id')).toContain('Tab for TWS');
  });

  it('asks for positive ID before a First Kill shot', () => {
    const hint = tutorialHint(
      vm({
        tracks: [
          {
            trackId: 'h1',
            rangeNm: 20,
            azimuthDeg: 0,
            altFt: 20000,
            headingDeg: 180,
            closureKn: 600,
            speedKn: 440,
            idState: 'UNKNOWN',
            dlIdState: 'HOSTILE',
            dlOnly: false,
            designation: 'L_AND_S',
            state: 'TRACKED',
            quality: 1,
            rank: null,
          },
        ],
      }),
      'first-kill',
    );
    expect(hint).toContain('Press E');
  });

  it('uses current controls in the generic fallback hint', () => {
    expect(tutorialHint(vm({ rawReturns: [{ rangeNm: 20, azimuthDeg: 0, strength: 1, freshness: 1 }] }))).toContain(
      'Tab',
    );
  });
});
