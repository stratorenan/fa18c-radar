/** Lightweight guided-intro hints, driven by the live picture. Pure (takes a ViewModel). */
import type { ViewModel } from '../sim/types';

const passed = (vm: ViewModel, objectiveId: string): boolean =>
  vm.objectives.some((o) => o.id === objectiveId && o.passed);

const lsTrack = (vm: ViewModel) => vm.tracks.find((t) => t.designation === 'L_AND_S');

const hasOwnRadarTrack = (vm: ViewModel): boolean => vm.tracks.some((t) => !t.dlOnly);

function firstFlightHint(vm: ViewModel): string | null {
  if (passed(vm, 'kill')) return 'Training complete — all hostiles destroyed';
  if (vm.radar.mode === 'RWS' && vm.rawReturns.length === 0) {
    return 'RWS search: keep the cursor near the datalink bandit; adjust range, bars, and antenna elevation if no bricks paint';
  }
  const ls = lsTrack(vm);
  if (!ls) return 'Cursor over the red bandit, then click or press Enter to make it the L&S';
  if (ls.idState === 'UNKNOWN') return 'Press E to interrogate the L&S; positive ID enables the valid shoot cue';
  if (!vm.wez?.shootCue) return 'Hold the L&S and wait until the DLZ shows IN RNG or SHOOT';
  return 'Valid AIM-120 shot — press Space to fire; R is optional if you want STT';
}

function scanManagementHint(vm: ViewModel): string | null {
  if (passed(vm, 'detect')) return 'All hostiles painted by own radar — scan-management objective complete';
  if (vm.radar.rangeScaleNm < 80) return 'Press ] until the range scale is 80 NM; the small far contact starts beyond 40 NM';
  if (vm.radar.bars < 4) return 'Press B for a 4- or 6-bar scan to cover the high and low groups';
  if (vm.rawReturns.length === 0) {
    return 'Use PgUp/PgDn or mouse wheel until the cursor altitude numbers bracket the datalink contact altitude';
  }
  return 'Keep sweeping each datalink contact with your own radar; adjust antenna elevation for the high and low bandits';
}

function sortIdHint(vm: ViewModel): string | null {
  if (passed(vm, 'id')) return 'Hostiles positively identified — sort/ID objective complete';
  if (vm.radar.mode === 'RWS' && !vm.radar.ltws) {
    return 'Build trackfiles: press Tab for TWS, or click MFD DATA for RWS LTWS';
  }
  if (vm.tracks.length === 0) return 'Let the scan build tracks before interrogating';
  const ls = lsTrack(vm);
  if (!ls) return 'Cursor over a suspect track, then click or press Enter to make it the L&S';
  if (ls.idState === 'UNKNOWN') return 'Press E to interrogate the L&S, then move the cursor to the next suspect';
  return 'That track is identified — designate the next unknown/suspect track and press E';
}

function firstKillHint(vm: ViewModel): string | null {
  if (passed(vm, 'kill')) return 'Both bandits destroyed — WEZ training complete';
  if (vm.radar.mode === 'RWS' && vm.rawReturns.length === 0 && !hasOwnRadarTrack(vm)) {
    return 'Find the bandits first: RWS search, range 40/80 NM, and bracket them with antenna elevation';
  }
  const ls = lsTrack(vm);
  if (!ls) return 'Designate a hostile as L&S with click/Enter; use the datalink color as backup';
  if (ls.idState === 'UNKNOWN') return 'Press E to confirm hostile ID before shooting';
  if (!vm.wez?.shootCue) return 'Do not fire yet — wait until the DLZ shows IN RNG or SHOOT';
  if (vm.engagements.length > 0) return 'Missile away — keep supporting, then designate the next bandit';
  return 'Clean shot: press Space to launch the AIM-120';
}

function genericHint(vm: ViewModel): string | null {
  if (vm.radar.mode === 'RWS' && vm.rawReturns.length === 0) {
    return 'RWS search: adjust range, bars (B), and antenna elevation (PgUp/PgDn or wheel) to paint contacts';
  }
  if (vm.radar.mode === 'RWS') {
    return 'Contacts found — click/Enter for an RWS L&S, or press Tab for TWS trackfiles';
  }
  if (vm.tracks.length === 0) {
    return 'In TWS, let the scan build trackfiles on the contacts';
  }
  if (!vm.tracks.some((t) => t.idState !== 'UNKNOWN')) {
    return 'Move the cursor over a track, designate it, then press E to identify it';
  }
  const ls = lsTrack(vm);
  if (!ls) {
    return 'Click a track or press Enter to designate it Launch & Steering';
  }
  if (ls.state !== 'STT') {
    return 'Press R if you need STT; AIM-120 can launch from the L&S when IN RNG/SHOOT is valid';
  }
  return 'Locked. With a valid shoot cue, press Space to fire';
}

export function tutorialHint(vm: ViewModel, scenarioId?: string | null): string | null {
  switch (scenarioId) {
    case 'first-flight':
      return firstFlightHint(vm);
    case 'scan-management':
      return scanManagementHint(vm);
    case 'sort-id':
      return sortIdHint(vm);
    case 'first-kill':
      return firstKillHint(vm);
    default:
      return genericHint(vm);
  }
}
