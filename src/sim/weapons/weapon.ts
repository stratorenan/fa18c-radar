/** Weapon runtime state + loadout helpers. Pure, DOM-free. */
import type { Guidance } from '../types';
import type { ScenarioWeapon } from '../scenario';

export interface WeaponState {
  id: string;
  name: string;
  guidance: Guidance;
  rMaxRefNm: number;
  rNeRefNm: number;
  rMinNm: number;
  supportRequirement: 'NONE' | 'STT_TO_IMPACT' | 'ACTIVE_HANDOFF';
  rounds: number;
}

export const cloneLoadout = (loadout: ScenarioWeapon[]): WeaponState[] =>
  loadout.map((w) => ({ ...w }));

export const findWeapon = (loadout: WeaponState[], id: string | null): WeaponState | undefined =>
  loadout.find((w) => w.id === id);

/** Cycle to the next weapon id in the loadout (wraps). */
export function nextWeaponId(loadout: WeaponState[], currentId: string | null): string | null {
  if (loadout.length === 0) return null;
  const i = loadout.findIndex((w) => w.id === currentId);
  return loadout[(i + 1) % loadout.length].id;
}
