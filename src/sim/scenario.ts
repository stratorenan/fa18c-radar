/** Scenario schema types + runtime loader/validator (mirrors contracts/scenario.schema.json). */
import type { Vec3, Guidance } from './types';
import type { RcsClass } from './radar/modes';

export interface ScenarioWeapon {
  id: string;
  name: string;
  guidance: Guidance;
  rMaxRefNm: number;
  rNeRefNm: number;
  rMinNm: number;
  supportRequirement: 'NONE' | 'STT_TO_IMPACT' | 'ACTIVE_HANDOFF';
  rounds: number;
}

export interface ScenarioAircraft {
  id: string;
  allegiance: 'FRIEND' | 'HOSTILE' | 'NEUTRAL';
  type: string;
  rcsClass: RcsClass;
  iffResponds: boolean;
  position: Vec3;
  headingDeg: number;
  speedKn: number;
  behaviorId: string;
}

export type ObjectiveType =
  | 'DETECT_ALL_HOSTILES'
  | 'ID_CONTACTS'
  | 'KILL_HOSTILES'
  | 'NO_FRATRICIDE'
  | 'SURVIVE';

export interface ScenarioObjective {
  id: string;
  type: ObjectiveType;
  params?: Record<string, unknown>;
  weight: number;
}

export interface Scenario {
  id: string;
  title: string;
  difficulty: 'TRAINING' | 'STANDARD' | 'ADVANCED';
  brief: string;
  roe: { engageUnknown: boolean; requirePositiveId: boolean };
  /** When true, a Link-16 datalink/AWACS picture supplies passive (off-board) identity (MSI). */
  datalink?: boolean;
  ownship: { position: Vec3; headingDeg: number; speedKn: number; loadout: ScenarioWeapon[] };
  contacts: ScenarioAircraft[];
  objectives: ScenarioObjective[];
  timeLimitSec: number;
  terminal: {
    onAllObjectives: 'WIN';
    onTimeout: 'END' | 'LOSE';
    onOwnshipLost: 'LOSE';
  };
}

const RCS: RcsClass[] = ['SMALL', 'MEDIUM', 'LARGE'];
const ALLEGIANCE = ['FRIEND', 'HOSTILE', 'NEUTRAL'];
const DIFFICULTY = ['TRAINING', 'STANDARD', 'ADVANCED'];
const GUIDANCE = ['ACTIVE', 'SEMI_ACTIVE', 'IR'];
const OBJECTIVE_TYPES = [
  'DETECT_ALL_HOSTILES',
  'ID_CONTACTS',
  'KILL_HOSTILES',
  'NO_FRATRICIDE',
  'SURVIVE',
];

const isObj = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);
const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const isStr = (v: unknown): v is string => typeof v === 'string' && v.length > 0;
const isBool = (v: unknown): v is boolean => typeof v === 'boolean';

function checkVec3(v: unknown, path: string, errors: string[]): void {
  if (!isObj(v) || !isNum(v.x) || !isNum(v.y) || !isNum(v.alt)) {
    errors.push(`${path} must be { x, y, alt } numbers`);
  }
}

/** Validate raw scenario data. Returns the list of errors (empty = valid). */
export function validateScenario(data: unknown): string[] {
  const e: string[] = [];
  if (!isObj(data)) return ['scenario must be an object'];

  if (!isStr(data.id)) e.push('id is required');
  if (!isStr(data.title)) e.push('title is required');
  if (!DIFFICULTY.includes(data.difficulty as string)) e.push('difficulty invalid');
  if (!isStr(data.brief)) e.push('brief is required');
  if (!isNum(data.timeLimitSec) || (data.timeLimitSec as number) <= 0)
    e.push('timeLimitSec must be > 0');

  if (!isObj(data.roe) || !isBool(data.roe.engageUnknown) || !isBool(data.roe.requirePositiveId))
    e.push('roe must define engageUnknown and requirePositiveId booleans');

  if (!isObj(data.ownship)) {
    e.push('ownship is required');
  } else {
    checkVec3(data.ownship.position, 'ownship.position', e);
    if (!isNum(data.ownship.headingDeg)) e.push('ownship.headingDeg required');
    if (!isNum(data.ownship.speedKn)) e.push('ownship.speedKn required');
    if (!Array.isArray(data.ownship.loadout) || data.ownship.loadout.length === 0)
      e.push('ownship.loadout must be a non-empty array');
    else
      data.ownship.loadout.forEach((w: unknown, i: number) => {
        if (!isObj(w) || !isStr(w.id) || !GUIDANCE.includes(w.guidance as string))
          e.push(`ownship.loadout[${i}] invalid`);
      });
  }

  if (!Array.isArray(data.contacts)) {
    e.push('contacts must be an array');
  } else {
    data.contacts.forEach((c: unknown, i: number) => {
      if (!isObj(c)) {
        e.push(`contacts[${i}] invalid`);
        return;
      }
      if (!isStr(c.id)) e.push(`contacts[${i}].id required`);
      if (!ALLEGIANCE.includes(c.allegiance as string)) e.push(`contacts[${i}].allegiance invalid`);
      if (!RCS.includes(c.rcsClass as RcsClass)) e.push(`contacts[${i}].rcsClass invalid`);
      if (!isBool(c.iffResponds)) e.push(`contacts[${i}].iffResponds required`);
      checkVec3(c.position, `contacts[${i}].position`, e);
      if (!isNum(c.headingDeg)) e.push(`contacts[${i}].headingDeg required`);
      if (!isNum(c.speedKn)) e.push(`contacts[${i}].speedKn required`);
      if (!isStr(c.behaviorId)) e.push(`contacts[${i}].behaviorId required`);
    });
  }

  if (!Array.isArray(data.objectives) || data.objectives.length === 0) {
    e.push('objectives must be a non-empty array');
  } else {
    data.objectives.forEach((o: unknown, i: number) => {
      if (!isObj(o) || !isStr(o.id) || !OBJECTIVE_TYPES.includes(o.type as string) || !isNum(o.weight))
        e.push(`objectives[${i}] invalid`);
    });
  }

  if (!isObj(data.terminal)) e.push('terminal is required');
  if (data.datalink !== undefined && !isBool(data.datalink))
    e.push('datalink must be a boolean');

  return e;
}

/** Load and validate scenario data, throwing on invalid input. */
export function loadScenario(data: unknown): Scenario {
  const errors = validateScenario(data);
  if (errors.length > 0) {
    throw new Error(`Invalid scenario:\n - ${errors.join('\n - ')}`);
  }
  return data as Scenario;
}
