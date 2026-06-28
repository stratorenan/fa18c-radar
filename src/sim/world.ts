/**
 * Simulation world: createWorld / step / view. Pure, DOM-free, deterministic.
 * For the US1 milestone this implements RWS search + detection + the TDC readout.
 * Tracks, weapons, threats, and scoring slot into later phases behind the same contract.
 */
import { makeRng, type Rng } from './rng';
import { initialRadar, applyRadarCommand, type RadarState } from './radar/radar';
import { initialScan, advanceScan, azCrossed, inAzCoverage, inBarElevation, type ScanState } from './radar/scan';
import { detectionRangeNm, MAX_BRICK_AGE_SEC, MAX_BRICKS_PER_CONTACT } from './radar/modes';
import { detectionProbability, rollDetection } from './radar/detection';
import { integrate, type Aircraft } from './aircraft';
import { applyBehavior } from './behaviors';
import type { Scenario } from './scenario';
import {
  horizontalRangeNm,
  bearingDeg,
  relativeAzDeg,
  elevationDeg,
  aspectDeg,
  closureKn,
  velocityEN,
} from './math';
import type { Command, SimEvent, ViewModel, RawReturnView, Maneuver, Vec3 } from './types';

interface Brick {
  rangeNm: number;
  az: number;
  strength: number;
  ageSec: number;
}

export interface Ownship {
  pos: Vec3;
  headingDeg: number;
  speedKn: number;
  maneuver: Maneuver;
  weaponSelectedId: string | null;
  alive: boolean;
}

export interface World {
  time: number;
  rng: Rng;
  scenario: Scenario;
  ownship: Ownship;
  aircraft: Aircraft[];
  radar: RadarState;
  scan: ScanState;
  bricks: Map<string, Brick[]>;
  detected: Set<string>;
  ended: 'WIN' | 'LOSE' | 'END' | null;
  events: SimEvent[];
}

const cloneVec = (v: Vec3): Vec3 => ({ x: v.x, y: v.y, alt: v.alt });

export function createWorld(scenario: Scenario, seed: number): World {
  const radar = initialRadar();
  return {
    time: 0,
    rng: makeRng(seed),
    scenario,
    ownship: {
      pos: cloneVec(scenario.ownship.position),
      headingDeg: scenario.ownship.headingDeg,
      speedKn: scenario.ownship.speedKn,
      maneuver: 'HOT',
      weaponSelectedId: scenario.ownship.loadout[0]?.id ?? null,
      alive: true,
    },
    aircraft: scenario.contacts.map((c) => ({
      id: c.id,
      allegiance: c.allegiance,
      type: c.type,
      rcsClass: c.rcsClass,
      iffResponds: c.iffResponds,
      pos: cloneVec(c.position),
      headingDeg: c.headingDeg,
      speedKn: c.speedKn,
      behaviorId: c.behaviorId,
      alive: true,
    })),
    radar,
    scan: initialScan(radar),
    bricks: new Map(),
    detected: new Set(),
    ended: null,
    events: [],
  };
}

function addBrick(world: World, id: string, brick: Brick): void {
  let list = world.bricks.get(id);
  if (!list) {
    list = [];
    world.bricks.set(id, list);
  }
  list.push(brick);
  if (list.length > MAX_BRICKS_PER_CONTACT) list.shift();
}

function applyCommand(world: World, cmd: Command): void {
  switch (cmd.kind) {
    case 'SET_MODE':
    case 'SET_RANGE':
    case 'SET_AZ_WIDTH':
    case 'SET_BARS':
    case 'SET_ANTENNA_ELEV':
    case 'SLEW_CURSOR':
    case 'SET_CURSOR': {
      const warn = applyRadarCommand(world.radar, cmd);
      if (warn) world.events.push({ kind: 'WARNING', code: 'RADAR', message: warn });
      break;
    }
    case 'SET_MANEUVER':
      world.ownship.maneuver = cmd.maneuver;
      break;
    default:
      // Designation, ID, and weapons commands are implemented in later phases.
      break;
  }
}

export function step(world: World, dtSec: number, commands: Command[]): SimEvent[] {
  world.events = [];
  if (world.ended) return world.events;

  for (const cmd of commands) applyCommand(world, cmd);

  // Integrate ownship (straight-line for the US1 milestone).
  const ov = velocityEN(world.ownship.headingDeg, world.ownship.speedKn);
  world.ownship.pos.x += (ov.x / 3600) * dtSec;
  world.ownship.pos.y += (ov.y / 3600) * dtSec;

  // Integrate contacts with their behaviors.
  for (const ac of world.aircraft) {
    if (!ac.alive) continue;
    applyBehavior(ac, world.ownship.pos, dtSec);
    integrate(ac, dtSec);
  }

  // Advance the antenna and paint detections for this tick.
  const sweep = advanceScan(world.scan, world.radar, dtSec);
  const own = world.ownship.pos;
  for (const ac of world.aircraft) {
    if (!ac.alive) continue;
    const range = horizontalRangeNm(own, ac.pos);
    if (range > world.radar.rangeScaleNm) continue;
    const absB = bearingDeg(own, ac.pos);
    const relAz = relativeAzDeg(world.ownship.headingDeg, absB);
    if (!inAzCoverage(relAz, world.radar.azHalfWidthDeg)) continue;
    const elev = elevationDeg(own, ac.pos);
    if (!inBarElevation(elev, world.radar.antennaElevDeg, sweep.bar, world.radar.bars)) continue;
    if (!azCrossed(relAz, sweep.from, sweep.to)) continue;

    const asp = aspectDeg(own, ac.pos, ac.headingDeg);
    const p = detectionProbability(range, detectionRangeNm(ac.rcsClass), asp);
    if (rollDetection(world.rng, p)) {
      addBrick(world, ac.id, { rangeNm: range, az: relAz, strength: p, ageSec: 0 });
      if (!world.detected.has(ac.id)) {
        world.detected.add(ac.id);
        world.events.push({ kind: 'CONTACT_DETECTED', trackId: ac.id });
      }
    }
  }

  // Age and expire bricks.
  for (const [id, list] of world.bricks) {
    for (const b of list) b.ageSec += dtSec;
    const fresh = list.filter((b) => b.ageSec <= MAX_BRICK_AGE_SEC);
    if (fresh.length === 0) world.bricks.delete(id);
    else if (fresh.length !== list.length) world.bricks.set(id, fresh);
  }

  world.time += dtSec;

  if (world.time >= world.scenario.timeLimitSec) {
    world.ended = world.scenario.terminal.onTimeout;
    world.events.push({ kind: 'SCENARIO_ENDED', outcome: world.ended });
  }

  return world.events;
}

function cursorReadout(world: World): ViewModel['radar']['cursor']['readout'] {
  const { cursor, rangeScaleNm } = world.radar;
  const rangeTol = Math.max(1, rangeScaleNm * 0.06);
  const azTol = 4;
  let best: { ac: Aircraft; score: number } | null = null;
  const own = world.ownship.pos;
  for (const ac of world.aircraft) {
    if (!ac.alive || !world.bricks.has(ac.id)) continue;
    const range = horizontalRangeNm(own, ac.pos);
    const relAz = relativeAzDeg(world.ownship.headingDeg, bearingDeg(own, ac.pos));
    const dR = Math.abs(range - cursor.rangeNm);
    const dA = Math.abs(relAz - cursor.azimuthDeg);
    if (dR > rangeTol || dA > azTol) continue;
    const score = dR / rangeTol + dA / azTol;
    if (!best || score < best.score) best = { ac, score };
  }
  if (!best) return null;
  const ac = best.ac;
  return {
    rangeNm: horizontalRangeNm(own, ac.pos),
    bearingDeg: bearingDeg(own, ac.pos),
    closureKn: closureKn(
      own,
      world.ownship.headingDeg,
      world.ownship.speedKn,
      ac.pos,
      ac.headingDeg,
      ac.speedKn,
    ),
    altFt: ac.pos.alt,
  };
}

export function view(world: World): ViewModel {
  const rawReturns: RawReturnView[] = [];
  for (const list of world.bricks.values()) {
    for (const b of list) {
      rawReturns.push({
        rangeNm: b.rangeNm,
        azimuthDeg: b.az,
        strength: b.strength,
        ageFrames: Math.round(b.ageSec * 60),
      });
    }
  }

  return {
    time: world.time,
    radar: {
      mode: world.radar.mode,
      rangeScaleNm: world.radar.rangeScaleNm,
      azHalfWidthDeg: world.radar.azHalfWidthDeg,
      bars: world.radar.bars,
      antennaElevDeg: world.radar.antennaElevDeg,
      cursor: {
        rangeNm: world.radar.cursor.rangeNm,
        azimuthDeg: world.radar.cursor.azimuthDeg,
        readout: cursorReadout(world),
      },
      scanAzimuthDeg: world.scan.azDeg,
    },
    rawReturns,
    tracks: [],
    wez: null,
    rwr: [],
    incoming: [],
    engagements: [],
    ownship: {
      headingDeg: world.ownship.headingDeg,
      speedKn: world.ownship.speedKn,
      maneuver: world.ownship.maneuver,
      weaponSelectedId: world.ownship.weaponSelectedId,
      alive: world.ownship.alive,
    },
    objectives: world.scenario.objectives.map((o) => ({
      id: o.id,
      label: o.type,
      passed: false,
    })),
  };
}
