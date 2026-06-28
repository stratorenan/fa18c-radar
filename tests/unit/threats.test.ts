import { describe, it, expect } from 'vitest';
import {
  threatLevel,
  isWithinRwr,
  willLaunch,
  RWR_SEARCH_RANGE_NM,
  RWR_LOCK_RANGE_NM,
  THREAT_LAUNCH_RANGE_NM,
} from '../../src/sim/threats';

describe('threat / RWR model', () => {
  it('escalates SEARCH → LOCK → LAUNCH', () => {
    expect(threatLevel(RWR_SEARCH_RANGE_NM - 1, false)).toBe('SEARCH');
    expect(threatLevel(RWR_LOCK_RANGE_NM - 1, false)).toBe('LOCK');
    expect(threatLevel(RWR_LOCK_RANGE_NM - 1, true)).toBe('LAUNCH');
  });

  it('gates RWR visibility and launch by range', () => {
    expect(isWithinRwr(RWR_SEARCH_RANGE_NM)).toBe(true);
    expect(isWithinRwr(RWR_SEARCH_RANGE_NM + 1)).toBe(false);
    expect(willLaunch(THREAT_LAUNCH_RANGE_NM)).toBe(true);
    expect(willLaunch(THREAT_LAUNCH_RANGE_NM + 1)).toBe(false);
  });
});
