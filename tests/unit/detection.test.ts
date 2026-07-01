import { describe, it, expect } from 'vitest';
import { detectionProbability, rollDetection } from '../../src/sim/radar/detection';
import { makeRng } from '../../src/sim/rng';

describe('detection model', () => {
  it('is zero at or beyond the detection range', () => {
    expect(detectionProbability(75, 75, 0)).toBe(0);
    expect(detectionProbability(100, 75, 0)).toBe(0);
  });

  it('increases as the contact gets closer', () => {
    const far = detectionProbability(60, 75, 0);
    const near = detectionProbability(20, 75, 0);
    expect(near).toBeGreaterThan(far);
  });

  it('is harder at beam aspect than hot/cold', () => {
    const hot = detectionProbability(30, 75, 0);
    const beam = detectionProbability(30, 75, 90);
    const cold = detectionProbability(30, 75, 180);
    expect(beam).toBeLessThan(hot);
    expect(beam).toBeLessThan(cold);
  });

  it('never exceeds the cap', () => {
    expect(detectionProbability(0.1, 200, 0)).toBeLessThanOrEqual(0.97);
  });

  it('rollDetection respects the probability bounds deterministically', () => {
    const rng = makeRng(1);
    expect(rollDetection(rng, 1)).toBe(true); // rng() < 1 always
    expect(rollDetection(rng, 0)).toBe(false); // rng() < 0 never
  });
});

describe('detection PRF sensitivity', () => {
  it('defaults to INTL (backward-compatible with the PRF-agnostic model)', () => {
    expect(detectionProbability(30, 75, 90)).toBe(detectionProbability(30, 75, 90, 'INTL'));
    expect(detectionProbability(60, 75, 0)).toBe(detectionProbability(60, 75, 0, 'INTL'));
  });

  it('HI-PRF reaches farther in range than MED-PRF', () => {
    // A nose-aspect contact just past the reference range: HI still sees it, MED cannot.
    expect(detectionProbability(90, 80, 0, 'HIGH')).toBeGreaterThan(0);
    expect(detectionProbability(90, 80, 0, 'MED')).toBe(0);
  });

  it('HI-PRF favors the hot nose and is nearly blind to the cold tail', () => {
    const hot = detectionProbability(30, 75, 0, 'HIGH');
    const cold = detectionProbability(30, 75, 180, 'HIGH');
    expect(hot).toBeGreaterThan(cold);
    // ...and HI is worse at the tail than the all-aspect interleaved baseline.
    expect(cold).toBeLessThan(detectionProbability(30, 75, 180, 'INTL'));
  });

  it('MED-PRF is better than HI-PRF at beam aspect (all-aspect coverage)', () => {
    expect(detectionProbability(30, 75, 90, 'MED')).toBeGreaterThan(
      detectionProbability(30, 75, 90, 'HIGH'),
    );
  });

  it('still respects the probability cap under HI-PRF at close range', () => {
    expect(detectionProbability(1, 200, 0, 'HIGH')).toBeLessThanOrEqual(0.97);
  });
});
