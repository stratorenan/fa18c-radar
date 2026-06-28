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
