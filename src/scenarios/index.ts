/** Bundled scenario set, validated at load. */
import { loadScenario, type Scenario } from '../sim/scenario';
import trainingSearch from './training-search.json';
import trainingId from './training-id.json';
import interceptBasic from './intercept-basic.json';

export interface ScenarioEntry {
  id: string;
  title: string;
  difficulty: string;
  /** True for the guided onboarding scenario. */
  tutorial: boolean;
  data: Scenario;
}

const RAW: { tutorial: boolean; data: unknown }[] = [
  { tutorial: true, data: trainingSearch },
  { tutorial: false, data: trainingId },
  { tutorial: false, data: interceptBasic },
];

export const SCENARIOS: ScenarioEntry[] = RAW.map(({ tutorial, data }) => {
  const s = loadScenario(data);
  return { id: s.id, title: s.title, difficulty: s.difficulty, tutorial, data: s };
});

export const getScenario = (id: string): ScenarioEntry | undefined =>
  SCENARIOS.find((s) => s.id === id);
