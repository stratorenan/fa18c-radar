/** Truth-state aircraft and their kinematic integration. Pure, DOM-free. */
import { velocityEN } from './math';
import type { Vec3, Allegiance } from './types';
import type { RcsClass } from './radar/modes';

export interface Aircraft {
  id: string;
  allegiance: Exclude<Allegiance, 'UNKNOWN'>; // truth is never UNKNOWN
  type: string;
  rcsClass: RcsClass;
  iffResponds: boolean;
  pos: Vec3;
  headingDeg: number;
  speedKn: number;
  behaviorId: string;
  alive: boolean;
}

/** Advance an aircraft's position along its current heading/speed by dtSec. */
export function integrate(ac: Aircraft, dtSec: number): void {
  const v = velocityEN(ac.headingDeg, ac.speedKn); // knots (nm/hour) east/north
  ac.pos.x += (v.x / 3600) * dtSec;
  ac.pos.y += (v.y / 3600) * dtSec;
}
