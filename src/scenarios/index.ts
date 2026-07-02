/** Bundled scenario set, validated at load. */
import { loadScenario, type Scenario } from '../sim/scenario';
// Tier 1 — Training (datalink ON: the off-board picture is the "training wheels"
// so the learner can focus on operating the radar).
import firstFlight from './first-flight.json';
import scanManagement from './scan-management.json';
import sortId from './sort-id.json';
import firstKill from './first-kill.json';
// Tier 2 — Standard, and Tier 3 — Advanced (datalink OFF: manual IFF/positive ID
// is the added difficulty).
import manualSort from './manual-sort.json';
import roeDiscipline from './roe-discipline.json';
import defendNotch from './defend-notch.json';
import raid4ship from './raid-4ship.json';
import wvrMerge from './wvr-merge.json';
import capstone from './capstone.json';

/** Mission-select grouping. */
export type ScenarioCategory = 'training' | 'mission';

export interface ScenarioEntry {
  id: string;
  title: string;
  difficulty: string;
  /** True when the scenario should show in-mission guidance hints. */
  tutorial: boolean;
  category: ScenarioCategory;
  data: Scenario;
}

const RAW: { tutorial: boolean; category: ScenarioCategory; data: unknown }[] = [
  // Tier 1 — Training (datalink ON), in teaching order.
  { tutorial: true, category: 'training', data: firstFlight },
  { tutorial: true, category: 'training', data: scanManagement },
  { tutorial: true, category: 'training', data: sortId },
  { tutorial: true, category: 'training', data: firstKill },
  // Tier 2 — Standard (datalink OFF).
  { tutorial: false, category: 'mission', data: manualSort },
  { tutorial: false, category: 'mission', data: roeDiscipline },
  { tutorial: false, category: 'mission', data: defendNotch },
  // Tier 3 — Advanced (datalink OFF).
  { tutorial: false, category: 'mission', data: raid4ship },
  { tutorial: false, category: 'mission', data: wvrMerge },
  { tutorial: false, category: 'mission', data: capstone },
];

export const SCENARIOS: ScenarioEntry[] = RAW.map(({ tutorial, category, data }) => {
  const s = loadScenario(data);
  return { id: s.id, title: s.title, difficulty: s.difficulty, tutorial, category, data: s };
});

export const getScenario = (id: string): ScenarioEntry | undefined =>
  SCENARIOS.find((s) => s.id === id);
