/** App-level phase machine: MENU → BRIEF → RUN → DEBRIEF. */
export type AppPhase = 'MENU' | 'BRIEF' | 'RUN' | 'DEBRIEF';

export interface AppState {
  phase: AppPhase;
  scenarioId: string | null;
}

export const createAppState = (): AppState => ({ phase: 'MENU', scenarioId: null });

const ALLOWED: Record<AppPhase, AppPhase[]> = {
  MENU: ['BRIEF'],
  BRIEF: ['RUN', 'MENU'],
  RUN: ['DEBRIEF', 'MENU'],
  DEBRIEF: ['MENU', 'BRIEF'],
};

/** Transition to a new phase if allowed; returns true on success. */
export function transition(state: AppState, to: AppPhase): boolean {
  if (!ALLOWED[state.phase].includes(to)) return false;
  state.phase = to;
  return true;
}
