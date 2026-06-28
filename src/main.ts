/** Entry point: wire scenario → world → loop → render + input for the US1 milestone. */
import { loadScenario } from './sim/scenario';
import { createWorld, view, type World } from './sim/world';
import { createLoop } from './app/loop';
import { renderScope, screenToRadar, type ScopeStatus } from './render/scope';
import { attachControls } from './input/controls';
import { nextWeaponId } from './sim/weapons/weapon';
import scenarioData from './scenarios/intercept-basic.json';

const canvas = document.getElementById('scope') as HTMLCanvasElement;
const ctx = canvas.getContext('2d');
if (!ctx) throw new Error('2D canvas context unavailable');

const scenario = loadScenario(scenarioData);
const world: World = createWorld(scenario, 0xc0ffee);
const status: ScopeStatus = { paused: false, timeScale: 1 };

const loop = createLoop({
  world,
  onRender: (w) => renderScope(ctx, canvas, view(w), status),
});

attachControls({
  emit: (cmd) => loop.queue(cmd),
  togglePause: () => {
    status.paused = !loop.isPaused();
    loop.setPaused(status.paused);
  },
  setTimeScale: (s) => {
    loop.setTimeScale(s);
    status.timeScale = s;
  },
  getRadar: () => view(world).radar,
  canvas,
  screenToRadar: (x, y) => screenToRadar(canvas, view(world), x, y),
  cycleWeapon: () => {
    const next = nextWeaponId(world.loadout, world.ownship.weaponSelectedId);
    if (next) loop.queue({ kind: 'SELECT_WEAPON', weaponId: next });
  },
});

loop.start();
