/** Scripted AI behaviors. Pure, DOM-free. Extended in later phases (crank/defend/employ). */
import { bearingDeg, horizontalRangeNm } from './math';
import { wrapDeg, wrapDegSigned, clamp } from './units';
import type { Aircraft } from './aircraft';
import type { Vec3 } from './types';

const TURN_RATE_DPS = 3; // gentle steering for scripted contacts

/** Steer an aircraft's heading toward a desired heading, capped by the turn rate. */
function steerToward(ac: Aircraft, desiredHeadingDeg: number, dtSec: number): void {
  const err = wrapDegSigned(desiredHeadingDeg - ac.headingDeg);
  const maxTurn = TURN_RATE_DPS * dtSec;
  ac.headingDeg = wrapDeg(ac.headingDeg + clamp(err, -maxTurn, maxTurn));
}

/**
 * Apply per-tick behavior. Recognized ids:
 *  - 'inbound'  : steer toward ownship (a closing raid)
 *  - 'cap-orbit': slow continuous right turn (a CAP)
 *  - 'transit'  : fly straight (airliner/neutral)
 * Unknown ids fly straight.
 */
export function applyBehavior(ac: Aircraft, ownPos: Vec3, dtSec: number): void {
  switch (ac.behaviorId) {
    case 'inbound': {
      const toOwn = bearingDeg(ac.pos, ownPos);
      // Stop pressing once merged to avoid overflying; keep heading otherwise.
      if (horizontalRangeNm(ac.pos, ownPos) > 5) steerToward(ac, toOwn, dtSec);
      break;
    }
    case 'cap-orbit':
      steerToward(ac, wrapDeg(ac.headingDeg + 30), dtSec);
      break;
    case 'transit':
    default:
      break;
  }
}
