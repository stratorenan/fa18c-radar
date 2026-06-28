/** Objective evaluation + score record. Pure, DOM-free. */
import type { World } from './world';
import type { ScenarioObjective } from './scenario';

export interface ObjectiveResult {
  id: string;
  type: string;
  passed: boolean;
  points: number;
}

export interface ScoreMetrics {
  timeToDetectSec: number | null;
  idAccuracyPct: number;
  fratricideCount: number;
  intercepts: number;
  weaponsUsed: number;
  survived: boolean;
}

export interface ScoreRecord {
  scenarioId: string;
  outcome: 'WIN' | 'LOSE' | 'END';
  perObjective: ObjectiveResult[];
  metrics: ScoreMetrics;
  totalScore: number;
  timestamp: number;
}

const FRATRICIDE_PENALTY = 200;

export function objectivePassed(world: World, o: ScenarioObjective): boolean {
  const hostiles = world.aircraft.filter((a) => a.allegiance === 'HOSTILE');
  switch (o.type) {
    case 'DETECT_ALL_HOSTILES':
      return hostiles.length > 0 && hostiles.every((h) => world.detected.has(h.id));
    case 'KILL_HOSTILES':
      return hostiles.length > 0 && hostiles.every((h) => !h.alive);
    case 'ID_CONTACTS':
      return hostiles.length > 0 && hostiles.every((h) => world.identified.has(h.id));
    case 'NO_FRATRICIDE':
      return world.metrics.fratricideCount === 0;
    case 'SURVIVE':
      return world.ownship.alive;
    default:
      return false;
  }
}

export function buildScoreRecord(world: World, outcome: 'WIN' | 'LOSE' | 'END'): ScoreRecord {
  const perObjective: ObjectiveResult[] = world.scenario.objectives.map((o) => {
    const passed = objectivePassed(world, o);
    return { id: o.id, type: o.type, passed, points: passed ? o.weight * 100 : 0 };
  });
  const totalContacts = world.aircraft.length || 1;
  const metrics: ScoreMetrics = {
    timeToDetectSec: world.metrics.timeToDetectSec,
    idAccuracyPct: Math.round((world.identified.size / totalContacts) * 100),
    fratricideCount: world.metrics.fratricideCount,
    intercepts: world.metrics.intercepts,
    weaponsUsed: world.metrics.weaponsUsed,
    survived: world.ownship.alive,
  };
  const objectivePoints = perObjective.reduce((sum, r) => sum + r.points, 0);
  const totalScore = Math.max(0, objectivePoints - metrics.fratricideCount * FRATRICIDE_PENALTY);
  return {
    scenarioId: world.scenario.id,
    outcome,
    perObjective,
    metrics,
    totalScore,
    timestamp: world.time,
  };
}
