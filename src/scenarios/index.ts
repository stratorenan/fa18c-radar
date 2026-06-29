/** Bundled scenario set, validated at load. */
import { loadScenario, type Scenario } from '../sim/scenario';
import trainingSearch from './training-search.json';
import trainingId from './training-id.json';
import datalinkSort from './datalink-sort.json';
import interceptBasic from './intercept-basic.json';

/** Mission-select grouping. */
export type ScenarioCategory = 'training' | 'mission';

export interface ScenarioEntry {
  id: string;
  title: string;
  difficulty: string;
  /** True for the guided onboarding scenario. */
  tutorial: boolean;
  category: ScenarioCategory;
  data: Scenario;
}

const RAW: { tutorial: boolean; category: ScenarioCategory; data: unknown }[] = [
  { tutorial: true, category: 'training', data: trainingSearch },
  { tutorial: false, category: 'training', data: trainingId },
  { tutorial: false, category: 'training', data: datalinkSort },
  { tutorial: false, category: 'mission', data: interceptBasic },
];

export const SCENARIOS: ScenarioEntry[] = RAW.map(({ tutorial, category, data }) => {
  const s = loadScenario(data);
  return { id: s.id, title: s.title, difficulty: s.difficulty, tutorial, category, data: s };
});

export const getScenario = (id: string): ScenarioEntry | undefined =>
  SCENARIOS.find((s) => s.id === id);
