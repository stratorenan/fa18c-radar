import { describe, it, expect } from 'vitest';
import { createWorld } from '../../src/sim/world';
import { objectivePassed, buildScoreRecord } from '../../src/sim/scoring';
import { baseScenario, contact } from './fixtures';
import type { ScenarioObjective } from '../../src/sim/scenario';

function sc() {
  return baseScenario({
    contacts: [contact({ id: 'h1', allegiance: 'HOSTILE' })],
    objectives: [
      { id: 'd', type: 'DETECT_ALL_HOSTILES', weight: 1 },
      { id: 'k', type: 'KILL_HOSTILES', weight: 2 },
      { id: 'i', type: 'ID_CONTACTS', weight: 1 },
      { id: 'n', type: 'NO_FRATRICIDE', weight: 1 },
      { id: 's', type: 'SURVIVE', weight: 1 },
    ],
  });
}

const obj = (type: ScenarioObjective['type']): ScenarioObjective => ({ id: type, type, weight: 1 });

describe('objective evaluation', () => {
  it('evaluates each objective against world state', () => {
    const w = createWorld(sc(), 1);

    expect(objectivePassed(w, obj('DETECT_ALL_HOSTILES'))).toBe(false);
    w.detected.add('h1');
    expect(objectivePassed(w, obj('DETECT_ALL_HOSTILES'))).toBe(true);

    expect(objectivePassed(w, obj('KILL_HOSTILES'))).toBe(false);
    w.aircraft.find((a) => a.id === 'h1')!.alive = false;
    expect(objectivePassed(w, obj('KILL_HOSTILES'))).toBe(true);

    expect(objectivePassed(w, obj('ID_CONTACTS'))).toBe(false);
    w.identified.add('h1');
    expect(objectivePassed(w, obj('ID_CONTACTS'))).toBe(true);

    expect(objectivePassed(w, obj('NO_FRATRICIDE'))).toBe(true);
    w.metrics.fratricideCount = 1;
    expect(objectivePassed(w, obj('NO_FRATRICIDE'))).toBe(false);

    expect(objectivePassed(w, obj('SURVIVE'))).toBe(true);
    w.ownship.alive = false;
    expect(objectivePassed(w, obj('SURVIVE'))).toBe(false);
  });
});

describe('score record', () => {
  it('sums passed-objective points and applies the fratricide penalty', () => {
    const w = createWorld(sc(), 1);
    w.detected.add('h1');
    w.identified.add('h1');
    w.aircraft.find((a) => a.id === 'h1')!.alive = false;
    w.metrics.fratricideCount = 1;
    w.metrics.intercepts = 0;
    w.ownship.alive = false;

    const score = buildScoreRecord(w, 'LOSE');
    // detect(100) + kill(200) + id(100) = 400, minus 1 fratricide * 200 = 200
    expect(score.totalScore).toBe(200);
    expect(score.outcome).toBe('LOSE');
    expect(score.perObjective.find((o) => o.id === 'k')?.passed).toBe(true);
    expect(score.perObjective.find((o) => o.id === 'n')?.passed).toBe(false);
    expect(score.metrics.fratricideCount).toBe(1);
    expect(score.metrics.survived).toBe(false);
  });
});
