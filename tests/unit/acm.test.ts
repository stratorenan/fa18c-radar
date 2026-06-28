import { describe, it, expect } from 'vitest';
import { acmCone, isAcmMode, inAcmCone } from '../../src/sim/radar/acm';

describe('ACM auto-acquisition cones', () => {
  it('identifies ACM submodes', () => {
    expect(isAcmMode('ACM_BORE')).toBe(true);
    expect(isAcmMode('ACM_VERT')).toBe(true);
    expect(isAcmMode('ACM_WIDE')).toBe(true);
    expect(isAcmMode('RWS')).toBe(false);
    expect(isAcmMode('STT')).toBe(false);
    expect(acmCone('TWS')).toBeNull();
  });

  it('boresight is a tight cone', () => {
    expect(inAcmCone('ACM_BORE', 2, 2)).toBe(true);
    expect(inAcmCone('ACM_BORE', 5, 0)).toBe(false);
    expect(inAcmCone('ACM_BORE', 0, 5)).toBe(false);
  });

  it('vertical is a tall, narrow strip', () => {
    expect(inAcmCone('ACM_VERT', 2, 25)).toBe(true);
    expect(inAcmCone('ACM_VERT', 5, 10)).toBe(false);
  });

  it('wide is a broad cone', () => {
    expect(inAcmCone('ACM_WIDE', 25, 10)).toBe(true);
    expect(inAcmCone('ACM_WIDE', 35, 0)).toBe(false);
  });
});
