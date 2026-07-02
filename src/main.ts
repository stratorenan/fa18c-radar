/** Entry point: app-state machine (MENU → BRIEF → RUN → DEBRIEF) wiring sim + render + UI. */
import '@fontsource/press-start-2p/latin-400.css';
import '@fontsource/vt323/latin-400.css';
import { getScenario, type ScenarioCategory } from './scenarios/index';
import { createWorld, view, type World } from './sim/world';
import { createLoop, type Loop } from './app/loop';
import { renderScope, screenToRadar, screenToMfd, type ScopeStatus } from './render/scope';
import { attachControls } from './input/controls';
import { nextWeaponId } from './sim/weapons/weapon';
import { renderMenu, renderCategory } from './ui/menu';
import { renderStart } from './ui/start';
import { renderBrief } from './ui/brief';
import { renderDebrief } from './ui/debrief';
import { tutorialHint } from './ui/tutorial';
import { hide } from './ui/dom';
import { recordScore, getSettings, saveSettings } from './persistence/storage';
import { createAudioCues } from './audio/cues';
import { createMusic } from './audio/music';
import startUrl from './assets/start.png';
import splashUrl from './assets/splash.png';
import readyRoomUrl from './assets/ready-room.png';
import catapultUrl from './assets/catapult.png';
import winUrl from './assets/mission-complete.png';
import failedUrl from './assets/mission-failed.png';
import type { ViewModel } from './sim/types';

const canvas = document.getElementById('scope') as HTMLCanvasElement;
const ctx = canvas.getContext('2d');
const overlay = document.getElementById('overlay') as HTMLDivElement;
const commandsPanel = document.getElementById('commands') as HTMLElement;
if (!ctx) throw new Error('2D canvas context unavailable');
const drawCtx: CanvasRenderingContext2D = ctx;

/** The controls reference panel is only shown during a running mission. */
function setCommandsVisible(on: boolean): void {
  commandsPanel.classList.toggle('show', on);
}

// Artwork behind the overlay panels (tinted to keep text legible).
function setOverlayBg(url: string): void {
  overlay.style.background = `linear-gradient(rgba(5, 16, 10, 0.6), rgba(5, 16, 10, 0.72)), url(${url}) center / cover no-repeat`;
}
setOverlayBg(splashUrl);

type Phase = 'START' | 'MENU' | 'BRIEF' | 'RUN' | 'DEBRIEF';
let phase: Phase = 'START';
let world: World | null = null;
let loop: Loop | null = null;
let currentScenarioId: string | null = null;
let isTutorial = false;

const status: ScopeStatus = {
  paused: false,
  timeScale: 1,
  showLegend: getSettings().showLegend,
  colorblind: getSettings().colorblind,
  hint: null,
};

const cues = createAudioCues(getSettings().audioEnabled);
const music = createMusic(getSettings().audioEnabled);
let audioEnabled = getSettings().audioEnabled;

const EMPTY_RADAR: ViewModel['radar'] = {
  mode: 'RWS',
  rangeScaleNm: 40,
  azHalfWidthDeg: 70,
  bars: 4,
  antennaElevDeg: 0,
  cursor: { rangeNm: 20, azimuthDeg: 0, readout: null, altHiK: 0, altLoK: 0 },
  scanAzimuthDeg: 0,
  scanAzHalfWidthDeg: 70,
  scanCenterAzDeg: 0,
  scanCentering: 'MAN',
  frameTimeSec: 0,
  showBricks: true,
  prf: 'INTL',
  ltws: false,
  spotlight: false,
};

const CATEGORY_BG: Record<ScenarioCategory, string> = {
  training: readyRoomUrl,
  mission: catapultUrl,
};

function toStart(): void {
  phase = 'START';
  loop?.stop();
  loop = null;
  world = null;
  setCommandsVisible(false);
  setOverlayBg(startUrl);
  music.playMenu();
  renderStart(overlay, () => {
    cues.resume();
    toMenu();
  });
}

function toMenu(): void {
  phase = 'MENU';
  loop?.stop();
  loop = null;
  world = null;
  setCommandsVisible(false);
  music.playMenu();
  setOverlayBg(splashUrl);
  renderMenu(overlay, (category) => toCategory(category));
}

function toCategory(category: ScenarioCategory): void {
  phase = 'MENU';
  setOverlayBg(CATEGORY_BG[category]);
  renderCategory(
    overlay,
    category,
    (id) => toBrief(id),
    () => toMenu(),
  );
}

function toBrief(id: string): void {
  const entry = getScenario(id);
  if (!entry) return;
  phase = 'BRIEF';
  currentScenarioId = id;
  renderBrief(overlay, entry.data, () => startRun(id), () => toMenu());
}

function startRun(id: string): void {
  const entry = getScenario(id);
  if (!entry) return;
  currentScenarioId = id;
  isTutorial = entry.tutorial;
  hide(overlay);
  setCommandsVisible(true);
  phase = 'RUN';
  cues.resume();
  music.playMission();
  status.paused = false;
  status.timeScale = 1;
  status.hint = null;

  world = createWorld(entry.data, 0xc0ffee);
  loop = createLoop({
    world,
    onEvents: (events) => {
      for (const e of events) {
        if (e.kind === 'CONTACT_DETECTED') cues.detect();
        else if (e.kind === 'LOCK_ACQUIRED') cues.lock();
        else if (e.kind === 'WEAPON_LAUNCHED') cues.shoot();
        else if (e.kind === 'INCOMING_MISSILE' || e.kind === 'THREAT_WARNING') cues.threat();
        else if (e.kind === 'COUNTERMEASURE') cues.shoot();
      }
      if (events.some((e) => e.kind === 'SCENARIO_ENDED')) toDebrief();
    },
    onRender: (w) => {
      const vm = view(w);
      status.hint = isTutorial ? tutorialHint(vm, currentScenarioId) : null;
      renderScope(drawCtx, canvas, vm, status);
    },
  });
  loop.start();
}

function toDebrief(): void {
  if (!world?.score) return;
  phase = 'DEBRIEF';
  loop?.stop();
  setCommandsVisible(false);
  const won = world.score.outcome === 'WIN';
  if (won) music.playWin();
  else music.playLose();
  setOverlayBg(won ? winUrl : failedUrl);
  recordScore(world.score.scenarioId, world.score.totalScore);
  renderDebrief(
    overlay,
    world.score,
    () => currentScenarioId && startRun(currentScenarioId),
    () => toMenu(),
  );
}

attachControls({
  isActive: () => phase === 'RUN',
  emit: (cmd) => loop?.queue(cmd),
  togglePause: () => {
    if (!loop) return;
    status.paused = !loop.isPaused();
    loop.setPaused(status.paused);
  },
  setTimeScale: (s) => {
    loop?.setTimeScale(s);
    status.timeScale = s;
  },
  toggleLegend: () => {
    status.showLegend = !status.showLegend;
    saveSettings({ showLegend: status.showLegend });
  },
  toggleColorblind: () => {
    status.colorblind = !status.colorblind;
    saveSettings({ colorblind: status.colorblind });
  },
  toggleAudio: () => {
    audioEnabled = !audioEnabled;
    cues.setEnabled(audioEnabled);
    music.setEnabled(audioEnabled);
    saveSettings({ audioEnabled });
  },
  getRadar: () => (world ? view(world).radar : EMPTY_RADAR),
  canvas,
  screenToRadar: (x, y) => (world ? screenToRadar(canvas, view(world), x, y) : null),
  screenToMfd: (x, y) => (world ? screenToMfd(canvas, view(world), x, y) : null),
  cycleWeapon: () => {
    if (!world) return;
    const next = nextWeaponId(world.loadout, world.ownship.weaponSelectedId);
    if (next) loop?.queue({ kind: 'SELECT_WEAPON', weaponId: next });
  },
});

toStart();
