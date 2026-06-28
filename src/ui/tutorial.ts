/** Lightweight guided-intro hints, driven by the live picture. Pure (takes a ViewModel). */
import type { ViewModel } from '../sim/types';

export function tutorialHint(vm: ViewModel): string | null {
  if (vm.radar.mode === 'RWS' && vm.rawReturns.length === 0) {
    return 'Adjust antenna tilt (PgUp/PgDn) and bars (B) to find the contacts';
  }
  if (vm.radar.mode === 'RWS') {
    return 'Contacts found — press T for TWS to build track files';
  }
  if (vm.tracks.length === 0) {
    return 'In TWS, let the scan build track files on the contacts';
  }
  if (!vm.tracks.some((t) => t.idState !== 'UNKNOWN')) {
    return 'Move the TDC over a track (mouse) and press I to identify it';
  }
  const ls = vm.tracks.find((t) => t.designation === 'L_AND_S');
  if (!ls) {
    return 'Click a track to designate it Launch & Steering';
  }
  if (ls.state !== 'STT') {
    return 'Designate the L&S again to lock STT';
  }
  return 'Locked. With a valid shoot cue, press Space to fire';
}
