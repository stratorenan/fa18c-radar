import type { Scenario, ScenarioAircraft } from '../../src/sim/scenario';

/** A minimal valid scenario for tests; ownship is stationary for stable geometry. */
export function baseScenario(overrides: Partial<Scenario> = {}): Scenario {
  return {
    id: 'test',
    title: 'Test Scenario',
    difficulty: 'TRAINING',
    brief: 'A test brief.',
    roe: { engageUnknown: false, requirePositiveId: true },
    ownship: {
      position: { x: 0, y: 0, alt: 20000 },
      headingDeg: 0,
      speedKn: 0,
      loadout: [
        {
          id: 'aim120',
          name: 'AIM-120',
          guidance: 'ACTIVE',
          rMaxRefNm: 30,
          rNeRefNm: 15,
          rMinNm: 2,
          supportRequirement: 'NONE',
          rounds: 4,
        },
      ],
    },
    contacts: [],
    objectives: [{ id: 'o1', type: 'KILL_HOSTILES', weight: 1 }],
    timeLimitSec: 3600,
    terminal: { onAllObjectives: 'WIN', onTimeout: 'END', onOwnshipLost: 'LOSE' },
    ...overrides,
  };
}

export function contact(overrides: Partial<ScenarioAircraft> = {}): ScenarioAircraft {
  return {
    id: 'c1',
    allegiance: 'HOSTILE',
    type: 'fighter',
    rcsClass: 'MEDIUM',
    iffResponds: false,
    position: { x: 0, y: 20, alt: 20000 },
    headingDeg: 180,
    speedKn: 0,
    behaviorId: 'transit',
    ...overrides,
  };
}
