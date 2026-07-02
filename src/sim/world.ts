/**
 * Simulation world: createWorld / step / view. Pure, DOM-free, deterministic.
 * Implements RWS search (US1) and TWS/STT tracking + identification (US2) behind the
 * sim-core contract. Weapons, threats, and scoring slot into later phases.
 */
import { makeRng, type Rng } from './rng';
import { initialRadar, applyRadarCommand, type RadarState } from './radar/radar';
import {
  initialScan,
  advanceScan,
  azCrossed,
  inAzCoverage,
  inBarElevation,
  frameTimeSec,
  type ScanState,
} from './radar/scan';
import { detectionRangeNm, MAX_BRICK_AGE_SEC, MAX_BRICKS_PER_CONTACT, BAR_DEG } from './radar/modes';
import { detectionProbability, rollDetection } from './radar/detection';
import {
  isNotched,
  exceedsAzGimbal,
  exceedsElGimbal,
  ageState,
  qualityForAge,
  MAX_TRACKFILES,
  GIMBAL_AZ_DEG,
  type TrackFile,
} from './radar/tracks';
import { resolveIdentity } from './identification';
import { cloneLoadout, findWeapon, type WeaponState } from './weapons/weapon';
import { computeWez, type Wez } from './weapons/wez';
import { timeToImpactSec, killProbability, AMRAAM_ACTIVE_TTI_SEC, type Engagement } from './weapons/engagement';
import { threatLevel, isWithinRwr, willLaunch } from './threats';
import { ACM_MAX_RANGE_NM, inAcmCone, isAcmMode } from './radar/acm';
import { buildScoreRecord, objectivePassed, type ScoreRecord } from './scoring';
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
import type { Command, SimEvent, ViewModel, RawReturnView, TrackView, Vec3, PrfMode, Allegiance } from './types';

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
  /** Time (sec) countermeasures were last deployed, or null. */
  cmTime: number | null;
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
  tracks: Map<string, TrackFile>;
  loadout: WeaponState[];
  engagements: Engagement[];
  engCounter: number;
  hostileFired: Set<string>;
  metrics: {
    timeToDetectSec: number | null;
    fratricideCount: number;
    intercepts: number;
    weaponsUsed: number;
  };
  identified: Set<string>;
  score: ScoreRecord | null;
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
      cmTime: null,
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
    tracks: new Map(),
    loadout: cloneLoadout(scenario.ownship.loadout),
    engagements: [],
    engCounter: 0,
    hostileFired: new Set(),
    metrics: { timeToDetectSec: null, fratricideCount: 0, intercepts: 0, weaponsUsed: 0 },
    identified: new Set(),
    score: null,
    detected: new Set(),
    ended: null,
    events: [],
  };
}

// ----------------------------------------------------------------------------
// Geometry & track helpers
// ----------------------------------------------------------------------------

interface ContactGeom {
  rangeNm: number;
  relAzDeg: number;
  elevDeg: number;
  closureKn: number;
}

function geomOf(world: World, pos: Vec3, headingDeg: number, speedKn: number): ContactGeom {
  const own = world.ownship;
  return {
    rangeNm: horizontalRangeNm(own.pos, pos),
    relAzDeg: relativeAzDeg(own.headingDeg, bearingDeg(own.pos, pos)),
    elevDeg: elevationDeg(own.pos, pos),
    closureKn: closureKn(own.pos, own.headingDeg, own.speedKn, pos, headingDeg, speedKn),
  };
}

const contactGeom = (world: World, ac: Aircraft): ContactGeom =>
  geomOf(world, ac.pos, ac.headingDeg, ac.speedKn);

const trackGeom = (world: World, tr: TrackFile): ContactGeom =>
  geomOf(world, tr.estPos, tr.estHeadingDeg, tr.estSpeedKn);

const aircraftById = (world: World, id: string): Aircraft | undefined =>
  world.aircraft.find((a) => a.id === id);

/** Protect L&S, DT2, and the STT lock; evict the weakest other track when at capacity. */
function evictIfFull(world: World): void {
  if (world.tracks.size < MAX_TRACKFILES) return;
  const r = world.radar;
  let worst: TrackFile | null = null;
  for (const t of world.tracks.values()) {
    if (t.trackId === r.lsTrackId || t.trackId === r.dt2TrackId || t.trackId === r.lockedTrackId) continue;
    if (!worst || t.quality < worst.quality) worst = t;
  }
  if (worst) dropTrack(world, worst.trackId, 'COAST');
}

/** Dead-reckon every non-fresh, non-STT track by its last velocity (jumps when re-detected). */
function extrapolateTracks(world: World, dtSec: number): void {
  for (const tr of world.tracks.values()) {
    if (tr.state === 'STT' || tr.lastUpdateTime === world.time) continue;
    const rad = (tr.estHeadingDeg * Math.PI) / 180;
    const nm = (tr.estSpeedKn * dtSec) / 3600;
    tr.estPos.x += Math.sin(rad) * nm;
    tr.estPos.y += Math.cos(rad) * nm;
  }
}

/**
 * Link-16 datalink: maintain a trackfile for every networked contact even when own radar
 * cannot (outside the scan volume, in the Doppler notch, beyond gimbal). Awareness only —
 * it never marks a contact as own-radar 'detected' or 'identified', so the detection/PID
 * objectives and weapons ROE still require the radar and IFF.
 */
function updateDatalink(world: World): void {
  if (!world.scenario.datalink) return;
  for (const ac of world.aircraft) {
    if (ac.alive) upsertTrack(world, ac);
  }
}

function upsertTrack(world: World, ac: Aircraft): TrackFile {
  const g = contactGeom(world, ac);
  let tr = world.tracks.get(ac.id);
  if (!tr) {
    evictIfFull(world);
    tr = {
      trackId: ac.id,
      sourceAircraftId: ac.id,
      state: 'TRACKED',
      estPos: cloneVec(ac.pos),
      estHeadingDeg: ac.headingDeg,
      estSpeedKn: ac.speedKn,
      estClosureKn: g.closureKn,
      idState: 'UNKNOWN',
      dlIdState: world.scenario.datalink ? resolveIdentity(ac) : null,
      designation: 'NONE',
      lastUpdateTime: world.time,
      quality: 1,
    };
    world.tracks.set(ac.id, tr);
  } else {
    tr.estPos = cloneVec(ac.pos);
    tr.estHeadingDeg = ac.headingDeg;
    tr.estSpeedKn = ac.speedKn;
    tr.estClosureKn = g.closureKn;
    tr.lastUpdateTime = world.time;
    tr.quality = 1;
    if (tr.state === 'COASTING') tr.state = 'TRACKED';
  }
  return tr;
}

function dropTrack(world: World, id: string, reason: 'COAST' | 'GIMBAL' | 'NOTCH' | 'KILLED'): void {
  world.tracks.delete(id);
  if (world.radar.lsTrackId === id) world.radar.lsTrackId = null;
  if (world.radar.dt2TrackId === id) world.radar.dt2TrackId = null;
  if (world.radar.lockedTrackId === id) {
    world.radar.lockedTrackId = null;
    world.radar.mode = world.radar.sttReturnMode;
  }
  world.events.push({ kind: 'TRACK_DROPPED', trackId: id, reason });
}

function markOwnRadarDetected(world: World, id: string): void {
  if (world.detected.has(id)) return;
  world.detected.add(id);
  world.events.push({ kind: 'CONTACT_DETECTED', trackId: id });
}

/** Remove undesignated (latent SA) trackfiles — used when LTWS is switched off. */
function clearLatentTracks(world: World): void {
  for (const [id, tr] of world.tracks) {
    if (tr.designation === 'NONE') world.tracks.delete(id);
  }
}

function breakLock(world: World, reason: 'GIMBAL' | 'NOTCH' | 'BREAK'): void {
  const id = world.radar.lockedTrackId;
  if (!id) return;
  const tr = world.tracks.get(id);
  if (tr) tr.state = 'TRACKED';
  world.radar.lockedTrackId = null;
  world.radar.mode = world.radar.sttReturnMode;
  world.events.push({ kind: 'LOCK_LOST', trackId: id, reason });
}

function endScenario(world: World, outcome: 'WIN' | 'LOSE' | 'END'): void {
  if (world.ended) return;
  world.ended = outcome;
  world.score = buildScoreRecord(world, outcome);
  world.events.push({ kind: 'SCENARIO_ENDED', outcome });
}

function nearestTrackToCursor(world: World): TrackFile | null {
  const { cursor, rangeScaleNm } = world.radar;
  const rangeTol = Math.max(1, rangeScaleNm * 0.08);
  const azTol = 5;
  let best: { tr: TrackFile; score: number } | null = null;
  for (const tr of world.tracks.values()) {
    if (tr.state === 'DROPPED') continue;
    const g = trackGeom(world, tr);
    const dR = Math.abs(g.rangeNm - cursor.rangeNm);
    const dA = Math.abs(g.relAzDeg - cursor.azimuthDeg);
    if (dR > rangeTol || dA > azTol) continue;
    const score = dR / rangeTol + dA / azTol;
    if (!best || score < best.score) best = { tr, score };
  }
  return best ? best.tr : null;
}

function nearestContactToCursor(world: World): Aircraft | null {
  const { cursor, rangeScaleNm } = world.radar;
  const rangeTol = Math.max(1, rangeScaleNm * 0.08);
  const azTol = 5;
  let best: { ac: Aircraft; score: number } | null = null;
  for (const ac of world.aircraft) {
    if (!ac.alive || !world.bricks.has(ac.id)) continue;
    const g = contactGeom(world, ac);
    const dR = Math.abs(g.rangeNm - cursor.rangeNm);
    const dA = Math.abs(g.relAzDeg - cursor.azimuthDeg);
    if (dR > rangeTol || dA > azTol) continue;
    const score = dR / rangeTol + dA / azTol;
    if (!best || score < best.score) best = { ac, score };
  }
  return best ? best.ac : null;
}

// ----------------------------------------------------------------------------
// Operator actions
// ----------------------------------------------------------------------------

/** Allegiance multiplier for threat priority (hostiles rank above unknowns/friends). */
function allegianceThreatWeight(a: Allegiance): number {
  switch (a) {
    case 'HOSTILE':
      return 1;
    case 'UNKNOWN':
      return 0.8;
    case 'NEUTRAL':
      return 0.3;
    case 'FRIEND':
      return 0.1;
    default:
      return 0.8;
  }
}

/** Threat-priority score: closer + faster-closing + hotter-aspect + hostile ranks higher. */
function threatScore(world: World, tr: TrackFile): number {
  const g = trackGeom(world, tr);
  const range = Math.max(g.rangeNm, 1);
  const aspect = aspectDeg(world.ownship.pos, tr.estPos, tr.estHeadingDeg);
  const base = 1000 / range + Math.max(0, g.closureKn) / 50 + ((180 - aspect) / 180) * 5;
  // Rank by the MSI-fused identity: a datalink-confirmed friend/neutral ranks low even
  // before own-sensor IFF, so friendlies don't sit above hostiles in the threat list.
  const id = tr.idState !== 'UNKNOWN' ? tr.idState : (tr.dlIdState ?? 'UNKNOWN');
  return base * allegianceThreatWeight(id);
}

/** Live tracks sorted by descending threat priority (index 0 = Rank 1). */
function rankedTracks(world: World): TrackFile[] {
  return [...world.tracks.values()]
    .filter((t) => t.state !== 'DROPPED')
    .sort((a, b) => {
      const d = threatScore(world, b) - threatScore(world, a);
      return d !== 0 ? d : a.trackId.localeCompare(b.trackId);
    });
}

function setLandS(world: World, tr: TrackFile): void {
  for (const t of world.tracks.values()) if (t.designation === 'L_AND_S') t.designation = 'NONE';
  tr.designation = 'L_AND_S';
  world.radar.lsTrackId = tr.trackId;
}

function lockSTT(world: World, tr: TrackFile): void {
  // Remember which search mode to fall back to when the lock later breaks.
  world.radar.sttReturnMode = world.radar.mode === 'RWS' ? 'RWS' : 'TWS';
  world.radar.mode = 'STT';
  world.radar.lockedTrackId = tr.trackId;
  world.radar.lsTrackId = tr.trackId;
  tr.state = 'STT';
  tr.designation = 'L_AND_S';
  world.events.push({ kind: 'LOCK_ACQUIRED', trackId: tr.trackId });
}

function designate(world: World): void {
  const mode = world.radar.mode;
  if (mode === 'RWS') {
    const ac = nearestContactToCursor(world);
    if (!ac) {
      recenterScanOnCursor(world);
      return;
    }
    const tr = upsertTrack(world, ac);
    if (tr.trackId === world.radar.lsTrackId) {
      lockSTT(world, tr); // second depress on the current L&S → STT
    } else {
      // First depress / move: soft L&S trackfile, stay in RWS (no auto-STT).
      // AIM-120 is employable against this L&S.
      setLandS(world, tr);
    }
    return;
  }
  if (mode !== 'TWS') return;
  // Single contextual TDC depress: L&S → DT2 → promote → STT, by what's under the cursor.
  const tr = nearestTrackToCursor(world);
  if (!tr) {
    recenterScanOnCursor(world);
    return;
  }
  const r = world.radar;
  if (tr.trackId === r.lsTrackId) {
    lockSTT(world, tr); // depress on the L&S again → STT
  } else if (tr.trackId === r.dt2TrackId) {
    swapLandSDt2(world); // depress on the DT2 → promote it to L&S (old L&S becomes DT2)
  } else if (!r.lsTrackId) {
    setLandS(world, tr); // first designation → L&S
  } else {
    setDt2Track(world, tr); // an L&S already exists → make this the DT2
  }
}

/**
 * MAN scan centering: clicking empty space recenters the azimuth scan on the
 * cursor's azimuth, clamped so the swept volume stays within the antenna gimbal.
 * (At full width there is no room to offset, so it only takes effect once the
 * azimuth scan is narrowed.) In AUTO the computer owns the scan center, so
 * empty-space clicks are ignored.
 */
function recenterScanOnCursor(world: World): void {
  const r = world.radar;
  if (r.scanCentering !== 'MAN') return;
  const maxOffset = Math.max(0, GIMBAL_AZ_DEG - r.azHalfWidthDeg);
  r.scanCenterAzDeg = Math.max(-maxOffset, Math.min(maxOffset, r.cursor.azimuthDeg));
}

function undesignate(world: World): void {
  // From STT, undesignate breaks the lock back to the originating search mode.
  if (world.radar.lockedTrackId) {
    breakLock(world, 'BREAK');
    return;
  }
  const r = world.radar;
  // In RWS, undesignate clears the soft L&S back to pure search.
  if (world.radar.mode === 'RWS') {
    if (r.lsTrackId) {
      const tr = world.tracks.get(r.lsTrackId);
      if (tr) tr.designation = 'NONE';
      r.lsTrackId = null;
    }
    return;
  }
  if (world.radar.mode !== 'TWS') return;
  // With a DT2 designated, the button swaps L&S ↔ DT2.
  if (r.dt2TrackId) {
    swapLandSDt2(world);
    return;
  }
  const ranked = rankedTracks(world);
  if (ranked.length === 0) return;
  // No L&S yet → designate the Rank 1 (highest-threat) track.
  if (!r.lsTrackId) {
    setLandS(world, ranked[0]);
    return;
  }
  // L&S but no DT2 → step the L&S through tracks in threat-priority order.
  stepLandS(world);
}

function stepLandS(world: World): void {
  if (world.radar.mode !== 'TWS') return;
  const ranked = rankedTracks(world);
  if (ranked.length === 0) return;
  const cur = world.radar.lsTrackId;
  const idx = cur ? ranked.findIndex((t) => t.trackId === cur) : -1;
  setLandS(world, ranked[(idx + 1) % ranked.length]);
}

/** Set a specific track as the secondary designated target (DT2), clearing any prior DT2. */
function setDt2Track(world: World, tr: TrackFile): void {
  if (tr.trackId === world.radar.lsTrackId) return; // can't be both L&S and DT2
  for (const t of world.tracks.values()) if (t.designation === 'DT') t.designation = 'NONE';
  tr.designation = 'DT';
  world.radar.dt2TrackId = tr.trackId;
}

/** Swap the L&S and DT2 designations (promotes DT2 to L&S, demotes old L&S to DT2). */
function swapLandSDt2(world: World): void {
  const r = world.radar;
  const ls = r.lsTrackId ? world.tracks.get(r.lsTrackId) : null;
  const dt2 = r.dt2TrackId ? world.tracks.get(r.dt2TrackId) : null;
  if (!dt2) return;
  if (ls) ls.designation = 'DT';
  dt2.designation = 'L_AND_S';
  r.lsTrackId = dt2.trackId;
  r.dt2TrackId = ls ? ls.trackId : null;
}

/**
 * SCS toward the radar display (SCS-right). With an L&S set, lock STT on it. In RWS with
 * no L&S, AACQ the nearest boresight contact into an L&S (STT then follows on the next press).
 */
function sensorControlRight(world: World): void {
  if (world.radar.mode !== 'TWS' && world.radar.mode !== 'RWS') return;
  const id = world.radar.lsTrackId;
  const tr = id ? world.tracks.get(id) : null;
  if (tr) {
    lockSTT(world, tr);
    return;
  }
  // AACQ: no L&S yet → auto-acquire the nearest contact in the boresight gate (RWS only).
  if (world.radar.mode === 'RWS') {
    const ac = aacqTarget(world);
    if (ac) setLandS(world, upsertTrack(world, ac));
  }
}

/** AACQ gate: the painted contact nearest ownship (closest range) within the boresight cone. */
function aacqTarget(world: World): Aircraft | null {
  const GATE_DEG = 20;
  let best: { ac: Aircraft; rangeNm: number } | null = null;
  for (const ac of world.aircraft) {
    if (!ac.alive || !world.bricks.has(ac.id)) continue;
    const g = contactGeom(world, ac);
    if (Math.abs(g.relAzDeg) > GATE_DEG) continue;
    if (!best || g.rangeNm < best.rangeNm) best = { ac, rangeNm: g.rangeNm };
  }
  return best ? best.ac : null;
}

/** Designate the track under the cursor as the secondary target (DT2). Toggles off if same. */
function setDt2(world: World): void {
  if (world.radar.mode !== 'TWS') return;
  const tr = nearestTrackToCursor(world);
  if (!tr) {
    world.events.push({ kind: 'WARNING', code: 'ACQ', message: 'No track under cursor' });
    return;
  }
  if (world.radar.dt2TrackId === tr.trackId) {
    tr.designation = 'NONE';
    world.radar.dt2TrackId = null;
    return;
  }
  setDt2Track(world, tr);
}

/** AUTO keeps L&S/DT2 in the volume; MAN scans about boresight. */
function toggleScanCenter(world: World): void {
  world.radar.scanCentering = world.radar.scanCentering === 'AUTO' ? 'MAN' : 'AUTO';
  if (world.radar.scanCentering === 'MAN') world.radar.scanCenterAzDeg = 0;
}

function updateScanCenter(world: World): void {
  const r = world.radar;
  // Spotlight locks the scan center onto the TDC cursor (RWS only).
  if (r.spotlight && r.mode === 'RWS') {
    const lim = GIMBAL_AZ_DEG - SPOTLIGHT_HALF_WIDTH_DEG;
    r.scanCenterAzDeg = Math.max(-lim, Math.min(lim, r.cursor.azimuthDeg));
    return;
  }
  if (r.scanCentering !== 'AUTO' || r.mode !== 'TWS') return;
  const azs: number[] = [];
  for (const id of [r.lsTrackId, r.dt2TrackId]) {
    const tr = id ? world.tracks.get(id) : null;
    if (tr) azs.push(trackGeom(world, tr).relAzDeg);
  }
  if (azs.length === 0) return;
  const mid = azs.reduce((s, a) => s + a, 0) / azs.length;
  r.scanCenterAzDeg = Math.max(-GIMBAL_AZ_DEG + r.azHalfWidthDeg, Math.min(GIMBAL_AZ_DEG - r.azHalfWidthDeg, mid));
}

function interrogate(world: World): void {
  const id = world.radar.lsTrackId;
  const tr = id ? world.tracks.get(id) : nearestTrackToCursor(world);
  if (!tr || !tr.sourceAircraftId) {
    world.events.push({ kind: 'WARNING', code: 'ID', message: 'No track to interrogate' });
    return;
  }
  const ac = aircraftById(world, tr.sourceAircraftId);
  if (!ac) return;
  tr.idState = resolveIdentity(ac);
  world.identified.add(tr.trackId);
  world.events.push({ kind: 'ID_RESOLVED', trackId: tr.trackId, idState: tr.idState });
}

// ----------------------------------------------------------------------------
// Weapons & threats
// ----------------------------------------------------------------------------

function commitWeapon(world: World): void {
  const targetTrackId = world.radar.lockedTrackId ?? world.radar.lsTrackId;
  if (!targetTrackId) {
    world.events.push({ kind: 'WARNING', code: 'WPN', message: 'No target designated' });
    return;
  }
  const weapon = findWeapon(world.loadout, world.ownship.weaponSelectedId);
  if (!weapon) {
    world.events.push({ kind: 'WARNING', code: 'WPN', message: 'No weapon selected' });
    return;
  }
  if (weapon.rounds <= 0) {
    world.events.push({ kind: 'WARNING', code: 'WPN', message: `${weapon.name} winchester` });
    return;
  }
  const tr = world.tracks.get(targetTrackId);
  const ac = tr?.sourceAircraftId ? aircraftById(world, tr.sourceAircraftId) : undefined;
  if (!tr || !ac || !ac.alive) {
    world.events.push({ kind: 'WARNING', code: 'WPN', message: 'Invalid target' });
    return;
  }
  const g = contactGeom(world, ac);
  const wez = computeWez(weapon, g.rangeNm, g.closureKn);
  if (!wez.shootCue) {
    world.events.push({ kind: 'WARNING', code: 'WEZ', message: 'Out of envelope' });
    return;
  }
  if (
    weapon.supportRequirement === 'STT_TO_IMPACT' &&
    !(world.radar.mode === 'STT' && world.radar.lockedTrackId === targetTrackId)
  ) {
    world.events.push({ kind: 'WARNING', code: 'WPN', message: 'STT lock required' });
    return;
  }
  weapon.rounds -= 1;
  const eng: Engagement = {
    id: `E${++world.engCounter}`,
    attacker: 'OWNSHIP',
    weaponId: weapon.id,
    guidance: weapon.guidance,
    targetId: ac.id,
    launchTime: world.time,
    launchRangeNm: g.rangeNm,
    launchInRne: g.rangeNm <= wez.rNeNm,
    bearingDeg: g.relAzDeg,
    ttiSec: timeToImpactSec(g.rangeNm, g.closureKn),
    state: weapon.supportRequirement === 'STT_TO_IMPACT' ? 'SUPPORTING' : 'LAUNCHED',
    roeViolation: ac.allegiance !== 'HOSTILE',
  };
  world.engagements.push(eng);
  world.events.push({
    kind: 'WEAPON_LAUNCHED',
    engagementId: eng.id,
    weaponId: weapon.id,
    targetTrackId,
  });
  world.metrics.weaponsUsed += 1;
}

function acmAcquire(world: World): void {
  let best: { ac: Aircraft; range: number } | null = null;
  for (const ac of world.aircraft) {
    if (!ac.alive) continue;
    const g = contactGeom(world, ac);
    if (g.rangeNm > ACM_MAX_RANGE_NM) continue;
    if (!inAcmCone(world.radar.mode, g.relAzDeg, g.elevDeg)) continue;
    if (!best || g.rangeNm < best.range) best = { ac, range: g.rangeNm };
  }
  if (!best) return;
  markOwnRadarDetected(world, best.ac.id);
  lockSTT(world, upsertTrack(world, best.ac));
}

/** Sec of warning you must still have when you DEFEND for it to work (react-in-time skill). */
const DEFEND_MIN_TTI = 3;
/** How long the "DEFEND" HUD cue stays lit after deploying countermeasures (sec). */
const CM_CUE_SEC = 2;

/**
 * DEFEND: dispense chaff/flares and break. Defeats every inbound missile you still have time
 * to react to (time-to-impact above DEFEND_MIN_TTI); react too late and it gets through.
 */
function deployCountermeasures(world: World): void {
  world.ownship.cmTime = world.time;
  world.events.push({ kind: 'COUNTERMEASURE' });
  for (const e of world.engagements) {
    if (
      e.attacker === 'HOSTILE' &&
      (e.state === 'LAUNCHED' || e.state === 'SUPPORTING') &&
      e.ttiSec > DEFEND_MIN_TTI
    ) {
      e.state = 'TERMINAL_MISS';
    }
  }
}

function generateThreats(world: World): void {
  for (const ac of world.aircraft) {
    if (ac.allegiance !== 'HOSTILE' || !ac.alive || world.hostileFired.has(ac.id)) continue;
    const g = contactGeom(world, ac);
    if (!willLaunch(g.rangeNm)) continue;
    world.hostileFired.add(ac.id);
    const eng: Engagement = {
      id: `H${++world.engCounter}`,
      attacker: 'HOSTILE',
      weaponId: 'aa-missile',
      guidance: 'ACTIVE',
      targetId: 'OWNSHIP',
      launchTime: world.time,
      launchRangeNm: g.rangeNm,
      launchInRne: g.rangeNm <= 12,
      bearingDeg: g.relAzDeg,
      ttiSec: timeToImpactSec(g.rangeNm, Math.max(g.closureKn, 300)),
      state: 'LAUNCHED',
      roeViolation: false,
    };
    world.engagements.push(eng);
    world.events.push({ kind: 'THREAT_WARNING', bearingDeg: g.relAzDeg, level: 'LAUNCH' });
    world.events.push({
      kind: 'INCOMING_MISSILE',
      engagementId: eng.id,
      bearingDeg: g.relAzDeg,
      ttiSec: eng.ttiSec,
    });
  }
}

function stepEngagements(world: World, dtSec: number): void {
  for (const e of world.engagements) {
    if (e.state !== 'LAUNCHED' && e.state !== 'SUPPORTING') continue;
    if (e.attacker === 'OWNSHIP') {
      const ac = aircraftById(world, e.targetId);
      if (!ac || !ac.alive) {
        e.state = 'ABORTED';
        continue;
      }
      if (e.guidance === 'SEMI_ACTIVE') {
        const supported = world.radar.mode === 'STT' && world.radar.lockedTrackId === e.targetId;
        if (!supported) {
          e.state = 'TERMINAL_MISS';
          world.events.push({
            kind: 'ENGAGEMENT_ASSESSED',
            engagementId: e.id,
            result: 'MISS',
            roeViolation: e.roeViolation,
          });
          continue;
        }
      }
      e.ttiSec -= dtSec;
      if (e.ttiSec <= 0) {
        const hit = world.rng() < killProbability(e.launchInRne, false);
        if (hit) {
          ac.alive = false;
          if (world.tracks.has(ac.id)) dropTrack(world, ac.id, 'KILLED');
          e.state = 'TERMINAL_HIT';
          if (e.roeViolation) world.metrics.fratricideCount += 1;
          else world.metrics.intercepts += 1;
        } else {
          e.state = 'TERMINAL_MISS';
        }
        world.events.push({
          kind: 'ENGAGEMENT_ASSESSED',
          engagementId: e.id,
          result: hit ? 'HIT' : 'MISS',
          roeViolation: e.roeViolation,
        });
      }
    } else {
      // Hostile missile inbound on ownship. Defeated only by a timely DEFEND
      // (deployCountermeasures marks it TERMINAL_MISS); otherwise it runs to terminal.
      e.ttiSec -= dtSec;
      if (e.ttiSec <= 0) {
        const hit = world.rng() < killProbability(e.launchInRne, false);
        if (hit) {
          world.ownship.alive = false;
          world.events.push({ kind: 'OWNSHIP_HIT', engagementId: e.id });
          endScenario(world, 'LOSE');
          e.state = 'TERMINAL_HIT';
        } else {
          e.state = 'TERMINAL_MISS';
        }
      }
    }
  }
  world.engagements = world.engagements.filter(
    (e) => e.state === 'LAUNCHED' || e.state === 'SUPPORTING',
  );
}

function wezForTrack(world: World, trackId: string | null): Wez | null {
  const weapon = findWeapon(world.loadout, world.ownship.weaponSelectedId);
  if (!trackId || !weapon) return null;
  const tr = world.tracks.get(trackId);
  const ac = tr?.sourceAircraftId ? aircraftById(world, tr.sourceAircraftId) : undefined;
  if (!tr || !ac || !ac.alive) return null;
  const g = contactGeom(world, ac);
  const wez = computeWez(weapon, g.rangeNm, g.closureKn);
  const idOk = tr.idState === 'HOSTILE' || !world.scenario.roe.requirePositiveId;
  return { ...wez, shootCue: wez.shootCue && idOk, inNoEscape: wez.inNoEscape && idOk };
}

function ownshipWez(world: World): Wez | null {
  return wezForTrack(world, world.radar.lockedTrackId ?? world.radar.lsTrackId);
}

function applyCommand(world: World, cmd: Command): void {
  switch (cmd.kind) {
    case 'SET_MODE':
      if (cmd.mode === 'STT') {
        world.events.push({ kind: 'WARNING', code: 'RADAR', message: 'STT requires a designated track' });
        break;
      }
      {
        const warn = applyRadarCommand(world.radar, cmd);
        if (warn) world.events.push({ kind: 'WARNING', code: 'RADAR', message: warn });
      }
      break;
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
    case 'DEPLOY_COUNTERMEASURES':
      deployCountermeasures(world);
      break;
    case 'SELECT_WEAPON':
      if (findWeapon(world.loadout, cmd.weaponId)) world.ownship.weaponSelectedId = cmd.weaponId;
      break;
    case 'COMMIT_WEAPON':
      commitWeapon(world);
      break;
    case 'DESIGNATE':
      designate(world);
      break;
    case 'UNDESIGNATE':
      undesignate(world);
      break;
    case 'STEP_LS':
      stepLandS(world);
      break;
    case 'SET_DT2':
      setDt2(world);
      break;
    case 'LOCK_STT':
      sensorControlRight(world);
      break;
    case 'TOGGLE_SCAN_CENTER':
      toggleScanCenter(world);
      break;
    case 'TOGGLE_HITS':
      world.radar.showBricks = !world.radar.showBricks;
      break;
    case 'TOGGLE_PRF': {
      const order: PrfMode[] = ['INTL', 'HIGH', 'MED'];
      world.radar.prf = order[(order.indexOf(world.radar.prf) + 1) % order.length];
      break;
    }
    case 'TOGGLE_LTWS':
      world.radar.ltws = !world.radar.ltws;
      if (!world.radar.ltws) clearLatentTracks(world);
      break;
    case 'TOGGLE_SPOTLIGHT':
      world.radar.spotlight = !world.radar.spotlight;
      break;
    case 'INTERROGATE_IFF':
      interrogate(world);
      break;
    default:
      break;
  }
}

// ----------------------------------------------------------------------------
// Step
// ----------------------------------------------------------------------------

function addBrick(world: World, id: string, brick: Brick): void {
  let list = world.bricks.get(id);
  if (!list) {
    list = [];
    world.bricks.set(id, list);
  }
  list.push(brick);
  if (list.length > MAX_BRICKS_PER_CONTACT) list.shift();
}

/** Spotlight (SP) effective scan: a narrow, few-bar volume locked to the cursor for fast refresh. */
const SPOTLIGHT_HALF_WIDTH_DEG = 10;
const SPOTLIGHT_BARS = 2;

function effectiveScanConfig(world: World): { azHalfWidthDeg: RadarState['azHalfWidthDeg']; bars: RadarState['bars'] } {
  if (world.radar.spotlight && world.radar.mode === 'RWS') {
    return { azHalfWidthDeg: SPOTLIGHT_HALF_WIDTH_DEG, bars: SPOTLIGHT_BARS };
  }
  return { azHalfWidthDeg: world.radar.azHalfWidthDeg, bars: world.radar.bars };
}

export function step(world: World, dtSec: number, commands: Command[]): SimEvent[] {
  world.events = [];
  if (world.ended) return world.events;

  for (const cmd of commands) applyCommand(world, cmd);

  // Integrate ownship (straight-line for now).
  const ov = velocityEN(world.ownship.headingDeg, world.ownship.speedKn);
  world.ownship.pos.x += (ov.x / 3600) * dtSec;
  world.ownship.pos.y += (ov.y / 3600) * dtSec;

  for (const ac of world.aircraft) {
    if (!ac.alive) continue;
    applyBehavior(ac, world.ownship.pos, dtSec);
    integrate(ac, dtSec);
  }

  // Trackfile dead-reckoning between sweeps.
  extrapolateTracks(world, dtSec);

  // Link-16 datalink maintains networked tracks regardless of own-radar coverage.
  updateDatalink(world);

  // AUTO centering steers the scan to bracket L&S/DT2; MAN stays on boresight.
  updateScanCenter(world);

  // Sensor update: ACM auto-acquisition, or volume search (RWS/TWS). STT handled below.
  if (isAcmMode(world.radar.mode)) {
    acmAcquire(world);
  } else if (world.radar.mode !== 'STT') {
    const scanCfg = effectiveScanConfig(world);
    const sweep = advanceScan(world.scan, scanCfg, dtSec);
    const azHalf = scanCfg.azHalfWidthDeg;
    const scanBars = scanCfg.bars;
    const center = world.radar.scanCenterAzDeg;
    const own = world.ownship.pos;
    for (const ac of world.aircraft) {
      if (!ac.alive) continue;
      const range = horizontalRangeNm(own, ac.pos);
      if (range > world.radar.rangeScaleNm) continue;
      const absB = bearingDeg(own, ac.pos);
      const relAz = relativeAzDeg(world.ownship.headingDeg, absB);
      const scanAz = relAz - center;
      if (!inAzCoverage(scanAz, azHalf)) continue;
      const elev = elevationDeg(own, ac.pos);
      if (!inBarElevation(elev, world.radar.antennaElevDeg, sweep.bar, scanBars)) continue;
      if (!azCrossed(scanAz, sweep.from, sweep.to)) continue;

      const asp = aspectDeg(own, ac.pos, ac.headingDeg);
      const p = detectionProbability(range, detectionRangeNm(ac.rcsClass), asp, world.radar.prf);
      if (!rollDetection(world.rng, p)) continue;

      const closure = closureKn(
        own,
        world.ownship.headingDeg,
        world.ownship.speedKn,
        ac.pos,
        ac.headingDeg,
        ac.speedKn,
      );
      if (world.radar.mode === 'RWS') {
        // Beaming / near-zero-closure contacts fall in the Doppler notch → no brick
        // (notch width is PRF-dependent). Matches DCS "no bricks when notching."
        if (isNotched(closure, world.radar.prf)) continue;
        markOwnRadarDetected(world, ac.id);
        addBrick(world, ac.id, { rangeNm: range, az: relAz, strength: p, ageSec: 0 });
        // LTWS maintains latent SA trackfiles for every painted contact (capped at
        // MAX_TRACKFILES via eviction); otherwise only the soft-designated L&S is kept.
        if (world.radar.ltws || world.radar.lsTrackId === ac.id) upsertTrack(world, ac);
      } else {
        // TWS: maintain a track unless the contact is in the Doppler notch.
        if (!isNotched(closure)) {
          markOwnRadarDetected(world, ac.id);
          upsertTrack(world, ac);
        }
      }
    }
  }

  // STT: dedicated continuous track on the locked target.
  if (world.radar.mode === 'STT' && world.radar.lockedTrackId) {
    const tr = world.tracks.get(world.radar.lockedTrackId);
    const ac = tr?.sourceAircraftId ? aircraftById(world, tr.sourceAircraftId) : undefined;
    if (!tr) {
      world.radar.lockedTrackId = null;
      world.radar.mode = world.radar.sttReturnMode;
    } else if (!ac || !ac.alive) {
      dropTrack(world, tr.trackId, 'KILLED');
    } else {
      const g = contactGeom(world, ac);
      if (exceedsAzGimbal(g.relAzDeg) || exceedsElGimbal(g.elevDeg)) breakLock(world, 'GIMBAL');
      else if (isNotched(g.closureKn)) breakLock(world, 'NOTCH');
      else {
        upsertTrack(world, ac);
        tr.state = 'STT';
      }
    }
  }

  // Age tracks (coast → drop) for everything except the active STT lock.
  const toDrop: string[] = [];
  for (const tr of world.tracks.values()) {
    if (tr.state === 'STT') continue;
    const since = world.time - tr.lastUpdateTime;
    const st = ageState(since);
    if (st === 'DROPPED') toDrop.push(tr.trackId);
    else {
      tr.state = st;
      tr.quality = qualityForAge(since);
    }
  }
  for (const id of toDrop) dropTrack(world, id, 'COAST');

  // Record time-to-detect once every hostile is on the scope.
  if (world.metrics.timeToDetectSec === null) {
    const hostiles = world.aircraft.filter((a) => a.allegiance === 'HOSTILE');
    if (hostiles.length > 0 && hostiles.every((h) => world.detected.has(h.id))) {
      world.metrics.timeToDetectSec = world.time;
    }
  }

  // Weapons & threats: hostiles shoot back, missiles fly, outcomes resolve.
  generateThreats(world);
  stepEngagements(world, dtSec);

  // Win when every hostile is down.
  if (!world.ended) {
    const hadHostiles = world.aircraft.some((a) => a.allegiance === 'HOSTILE');
    const anyHostileAlive = world.aircraft.some((a) => a.allegiance === 'HOSTILE' && a.alive);
    if (hadHostiles && !anyHostileAlive) {
      endScenario(world, 'WIN');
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

  if (!world.ended && world.time >= world.scenario.timeLimitSec) {
    endScenario(world, world.scenario.terminal.onTimeout);
  }

  return world.events;
}

// ----------------------------------------------------------------------------
// View
// ----------------------------------------------------------------------------

/** Upper (dir=1) / lower (dir=-1) altitude limit (thousands ft) the beam covers at cursor range. */
function cursorAltK(world: World, dir: 1 | -1): number {
  const halfBeamDeg = (effectiveScanConfig(world).bars * BAR_DEG) / 2;
  const edgeDeg = world.radar.antennaElevDeg + dir * halfBeamDeg;
  const rangeFt = world.radar.cursor.rangeNm * 6076;
  const alt = world.ownship.pos.alt + rangeFt * Math.tan((edgeDeg * Math.PI) / 180);
  return Math.round(alt / 1000);
}

function cursorReadout(world: World): ViewModel['radar']['cursor']['readout'] {
  if (world.radar.mode === 'RWS') {
    const ac = nearestContactToCursor(world);
    if (!ac) return null;
    const g = contactGeom(world, ac);
    return {
      rangeNm: g.rangeNm,
      bearingDeg: bearingDeg(world.ownship.pos, ac.pos),
      closureKn: g.closureKn,
      altFt: ac.pos.alt,
      // HI-PRF resolves closure but leaves raw-search range ambiguous until MED/INTL or
      // until a maintained trackfile (L&S/LTWS) resolves the target range.
      rangeAmbiguous: world.radar.prf === 'HIGH' && !world.tracks.has(ac.id),
    };
  }
  const tr = nearestTrackToCursor(world);
  if (!tr) return null;
  const g = trackGeom(world, tr);
  return {
    rangeNm: g.rangeNm,
    bearingDeg: bearingDeg(world.ownship.pos, tr.estPos),
    closureKn: tr.estClosureKn,
    altFt: tr.estPos.alt,
    rangeAmbiguous: false, // a maintained trackfile has a resolved range
  };
}

export function view(world: World): ViewModel {
  const rawReturns: RawReturnView[] = [];
  if (world.radar.showBricks) {
    for (const list of world.bricks.values()) {
      for (const b of list) {
        rawReturns.push({
          rangeNm: b.rangeNm,
          azimuthDeg: b.az,
          strength: b.strength,
          freshness: Math.max(0, 1 - b.ageSec / MAX_BRICK_AGE_SEC),
        });
      }
    }
  }

  const ranks = new Map<string, number>();
  if (world.radar.mode === 'TWS' || (world.radar.mode === 'RWS' && world.radar.ltws)) {
    rankedTracks(world)
      .filter((t) => t.designation === 'NONE')
      .slice(0, 8)
      .forEach((t, i) => ranks.set(t.trackId, i + 1));
  }
  const tracks: TrackView[] = [];
  for (const tr of world.tracks.values()) {
    if (tr.state === 'DROPPED') continue;
    const g = trackGeom(world, tr);
    tracks.push({
      trackId: tr.trackId,
      rangeNm: g.rangeNm,
      azimuthDeg: g.relAzDeg,
      altFt: tr.estPos.alt,
      headingDeg: tr.estHeadingDeg,
      closureKn: tr.estClosureKn,
      speedKn: tr.estSpeedKn,
      idState: tr.idState,
      dlIdState: tr.dlIdState,
      dlOnly: !world.detected.has(tr.trackId),
      designation: tr.designation,
      state: tr.state === 'COASTING' ? 'COASTING' : tr.state === 'STT' ? 'STT' : 'TRACKED',
      quality: tr.quality,
      rank: ranks.get(tr.trackId) ?? null,
    });
  }

  const wezVm = ownshipWez(world);
  const dt2WezVm = world.radar.mode === 'TWS' ? wezForTrack(world, world.radar.dt2TrackId) : null;
  const rwr: { bearingDeg: number; level: 'SEARCH' | 'LOCK' | 'LAUNCH' }[] = [];
  for (const ac of world.aircraft) {
    if (ac.allegiance !== 'HOSTILE' || !ac.alive) continue;
    const g = contactGeom(world, ac);
    if (!isWithinRwr(g.rangeNm)) continue;
    rwr.push({ bearingDeg: g.relAzDeg, level: threatLevel(g.rangeNm, false) });
  }
  const incoming = world.engagements
    .filter((e) => e.attacker === 'HOSTILE')
    .map((e) => ({ engagementId: e.id, bearingDeg: e.bearingDeg, ttiSec: e.ttiSec }));
  const engagements = world.engagements
    .filter((e) => e.attacker === 'OWNSHIP')
    .map((e) => {
      const elapsed = Math.max(0, world.time - e.launchTime);
      const active = e.guidance === 'ACTIVE' && e.ttiSec <= AMRAAM_ACTIVE_TTI_SEC;

      return {
        engagementId: e.id,
        ttiSec: e.ttiSec,
        targetTrackId: e.targetId,
        progress: elapsed / Math.max(elapsed + e.ttiSec, 1e-3),
        active,
        ttaSec: e.guidance === 'ACTIVE' ? Math.max(0, e.ttiSec - AMRAAM_ACTIVE_TTI_SEC) : 0,
      };
    });
  const scanCfg = effectiveScanConfig(world);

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
        altHiK: cursorAltK(world, 1),
        altLoK: cursorAltK(world, -1),
      },
      scanAzimuthDeg: world.scan.azDeg + world.radar.scanCenterAzDeg,
      scanAzHalfWidthDeg: scanCfg.azHalfWidthDeg,
      scanCenterAzDeg: world.radar.scanCenterAzDeg,
      scanCentering: world.radar.scanCentering,
      frameTimeSec: frameTimeSec(scanCfg),
      showBricks: world.radar.showBricks,
      prf: world.radar.prf,
      ltws: world.radar.ltws,
      spotlight: world.radar.spotlight,
    },
    rawReturns,
    tracks,
    wez: wezVm
      ? {
          rAeroNm: wezVm.rAeroNm,
          shootCue: wezVm.shootCue,
          inNoEscape: wezVm.inNoEscape,
          breakX: wezVm.breakX,
          rMaxNm: wezVm.rMaxNm,
          rNeNm: wezVm.rNeNm,
          rMinNm: wezVm.rMinNm,
        }
      : null,
    dt2Wez: dt2WezVm
      ? {
          rAeroNm: dt2WezVm.rAeroNm,
          shootCue: dt2WezVm.shootCue,
          inNoEscape: dt2WezVm.inNoEscape,
          breakX: dt2WezVm.breakX,
          rMaxNm: dt2WezVm.rMaxNm,
          rNeNm: dt2WezVm.rNeNm,
          rMinNm: dt2WezVm.rMinNm,
        }
      : null,
    rwr,
    incoming,
    engagements,
    ownship: {
      headingDeg: world.ownship.headingDeg,
      speedKn: world.ownship.speedKn,
      defending: world.ownship.cmTime !== null && world.time - world.ownship.cmTime < CM_CUE_SEC,
      weaponSelectedId: world.ownship.weaponSelectedId,
      weaponLabel: (() => {
        const w = findWeapon(world.loadout, world.ownship.weaponSelectedId);
        return w ? `${w.name} ${w.rounds}` : null;
      })(),
      alive: world.ownship.alive,
    },
    objectives: world.scenario.objectives.map((o) => ({
      id: o.id,
      label: o.type,
      passed: objectivePassed(world, o),
    })),
  };
}
