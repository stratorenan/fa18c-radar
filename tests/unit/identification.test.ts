import { describe, it, expect } from 'vitest';
import { resolveIdentity, canEngage } from '../../src/sim/identification';
import type { Aircraft } from '../../src/sim/aircraft';

function ac(partial: Partial<Aircraft>): Aircraft {
  return {
    id: 'x',
    allegiance: 'HOSTILE',
    type: 'fighter',
    rcsClass: 'MEDIUM',
    iffResponds: false,
    pos: { x: 0, y: 0, alt: 0 },
    headingDeg: 0,
    speedKn: 0,
    behaviorId: 'transit',
    alive: true,
    ...partial,
  };
}

describe('identification', () => {
  it('resolves a military IFF responder as FRIEND', () => {
    expect(resolveIdentity(ac({ iffResponds: true, allegiance: 'FRIEND' }))).toBe('FRIEND');
  });

  it('resolves non-responders via off-board declaration (HOSTILE / NEUTRAL)', () => {
    expect(resolveIdentity(ac({ iffResponds: false, allegiance: 'HOSTILE' }))).toBe('HOSTILE');
    expect(resolveIdentity(ac({ iffResponds: false, allegiance: 'NEUTRAL' }))).toBe('NEUTRAL');
  });
});

describe('ROE engagement gating', () => {
  const roe = { engageUnknown: false, requirePositiveId: true };
  it('permits HOSTILE, forbids FRIEND/NEUTRAL', () => {
    expect(canEngage('HOSTILE', roe)).toBe(true);
    expect(canEngage('FRIEND', roe)).toBe(false);
    expect(canEngage('NEUTRAL', roe)).toBe(false);
  });

  it('gates UNKNOWN on positive-ID and engage-unknown ROE', () => {
    expect(canEngage('UNKNOWN', { engageUnknown: true, requirePositiveId: true })).toBe(false);
    expect(canEngage('UNKNOWN', { engageUnknown: true, requirePositiveId: false })).toBe(true);
    expect(canEngage('UNKNOWN', { engageUnknown: false, requirePositiveId: false })).toBe(false);
  });
});
