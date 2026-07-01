import { describe, it, expect } from 'vitest';
import {
  isNotched,
  notchClosureKn,
  exceedsAzGimbal,
  exceedsElGimbal,
  ageState,
  qualityForAge,
  COAST_TIME_SEC,
  DROP_TIME_SEC,
  NOTCH_CLOSURE_KN,
  GIMBAL_AZ_DEG,
  GIMBAL_EL_DEG,
} from '../../src/sim/radar/tracks';

describe('track lifecycle helpers', () => {
  it('rejects targets in the Doppler notch (near-zero closure)', () => {
    expect(isNotched(0)).toBe(true);
    expect(isNotched(NOTCH_CLOSURE_KN - 1)).toBe(true);
    expect(isNotched(NOTCH_CLOSURE_KN + 1)).toBe(false);
    expect(isNotched(-800)).toBe(false);
    expect(isNotched(800)).toBe(false);
  });

  it('widens the notch under HI-PRF and narrows it under MED-PRF', () => {
    expect(notchClosureKn('HIGH')).toBeGreaterThan(notchClosureKn('INTL'));
    expect(notchClosureKn('MED')).toBeLessThan(notchClosureKn('INTL'));
    // A 14 kn closer: notched by HI and INTL, but MED (narrowest) still sees it.
    expect(isNotched(14, 'HIGH')).toBe(true);
    expect(isNotched(14, 'INTL')).toBe(true);
    expect(isNotched(14, 'MED')).toBe(false);
    // A 22 kn closer: only HI-PRF still notches it.
    expect(isNotched(22, 'HIGH')).toBe(true);
    expect(isNotched(22, 'INTL')).toBe(false);
    expect(isNotched(22, 'MED')).toBe(false);
  });

  it('detects gimbal limits in azimuth and elevation', () => {
    expect(exceedsAzGimbal(GIMBAL_AZ_DEG + 1)).toBe(true);
    expect(exceedsAzGimbal(GIMBAL_AZ_DEG - 1)).toBe(false);
    expect(exceedsElGimbal(GIMBAL_EL_DEG + 1)).toBe(true);
    expect(exceedsElGimbal(-(GIMBAL_EL_DEG - 1))).toBe(false);
  });

  it('progresses TRACKED → COASTING → DROPPED with age', () => {
    expect(ageState(0)).toBe('TRACKED');
    expect(ageState(COAST_TIME_SEC - 0.1)).toBe('TRACKED');
    expect(ageState(COAST_TIME_SEC)).toBe('COASTING');
    expect(ageState(DROP_TIME_SEC - 0.1)).toBe('COASTING');
    expect(ageState(DROP_TIME_SEC)).toBe('DROPPED');
  });

  it('decays quality from 1 (fresh) to 0 (at drop)', () => {
    expect(qualityForAge(0)).toBe(1);
    expect(qualityForAge(DROP_TIME_SEC)).toBe(0);
    expect(qualityForAge(COAST_TIME_SEC)).toBeLessThan(1);
    expect(qualityForAge(COAST_TIME_SEC)).toBeGreaterThan(0);
  });
});
