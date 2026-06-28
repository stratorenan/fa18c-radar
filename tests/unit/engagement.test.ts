import { describe, it, expect } from 'vitest';
import { timeToImpactSec, killProbability } from '../../src/sim/weapons/engagement';

describe('engagement model', () => {
  it('time-to-impact is positive and shrinks with range and closure', () => {
    expect(timeToImpactSec(20, 800)).toBeGreaterThan(0);
    expect(timeToImpactSec(10, 800)).toBeLessThan(timeToImpactSec(20, 800));
    expect(timeToImpactSec(20, 1600)).toBeLessThan(timeToImpactSec(20, 0));
  });

  it('kill probability favors no-escape launches and is cut by defending', () => {
    expect(killProbability(true, false)).toBeGreaterThan(killProbability(false, false));
    expect(killProbability(true, true)).toBeLessThan(killProbability(true, false));
    expect(killProbability(false, true)).toBeLessThan(killProbability(false, false));
  });
});
