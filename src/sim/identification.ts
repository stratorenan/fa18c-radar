/** Multi-source identification + ROE engagement gating. Pure, DOM-free. */
import type { Allegiance } from './types';
import type { Aircraft } from './aircraft';

export interface Roe {
  engageUnknown: boolean;
  requirePositiveId: boolean;
}

/**
 * Resolve a contact's identity from IFF (military squawk) plus off-board declaration
 * (AWACS/datalink) and behavior. A military IFF response means FRIEND; otherwise the
 * off-board picture reveals HOSTILE or NEUTRAL.
 */
export function resolveIdentity(ac: Aircraft): Exclude<Allegiance, 'UNKNOWN'> {
  if (ac.iffResponds) return 'FRIEND';
  return ac.allegiance;
}

/** Whether the ROE permits engaging a track with the given resolved identity. */
export function canEngage(idState: Allegiance, roe: Roe): boolean {
  if (idState === 'FRIEND' || idState === 'NEUTRAL') return false;
  if (idState === 'HOSTILE') return true;
  // UNKNOWN:
  if (roe.requirePositiveId) return false;
  return roe.engageUnknown;
}
