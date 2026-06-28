/**
 * Fixed-timestep loop with pause + time-acceleration. Browser-facing (uses rAF).
 * Determinism guarantee: the sim always advances by a constant DT; the time factor
 * only changes how many fixed ticks run per real second (FR-029).
 */
import { step, type World } from '../sim/world';
import type { Command, SimEvent } from '../sim/types';

export const TICK_HZ = 60;
export const DT = 1 / TICK_HZ;
export const TIME_SCALES = [1, 2, 4, 8] as const;

export interface Loop {
  start(): void;
  stop(): void;
  setPaused(p: boolean): void;
  isPaused(): boolean;
  setTimeScale(s: number): void;
  getTimeScale(): number;
  queue(cmd: Command): void;
}

export function createLoop(opts: {
  world: World;
  onEvents?: (e: SimEvent[]) => void;
  onRender: (world: World) => void;
}): Loop {
  let paused = false;
  let timeScale = 1;
  let acc = 0;
  let last = 0;
  let raf = 0;
  const cmds: Command[] = [];

  const frame = (now: number): void => {
    raf = requestAnimationFrame(frame);
    if (last === 0) last = now;
    let dtReal = (now - last) / 1000;
    last = now;
    if (dtReal > 0.25) dtReal = 0.25; // clamp after a tab switch to avoid a spiral

    if (!paused) {
      acc += dtReal * timeScale;
      while (acc >= DT) {
        const batch = cmds.length ? cmds.splice(0, cmds.length) : [];
        const events = step(opts.world, DT, batch);
        if (events.length && opts.onEvents) opts.onEvents(events);
        acc -= DT;
      }
    }
    opts.onRender(opts.world);
  };

  return {
    start() {
      last = 0;
      acc = 0;
      raf = requestAnimationFrame(frame);
    },
    stop() {
      cancelAnimationFrame(raf);
    },
    setPaused(p) {
      paused = p;
    },
    isPaused() {
      return paused;
    },
    setTimeScale(s) {
      timeScale = s;
    },
    getTimeScale() {
      return timeScale;
    },
    queue(c) {
      cmds.push(c);
    },
  };
}
