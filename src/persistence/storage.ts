/** Versioned localStorage persistence for best scores + settings. Browser-facing. */

const KEY = 'fa18radar.v1';

export interface Settings {
  showLegend: boolean;
  colorblind: boolean;
  audioEnabled: boolean;
}

interface SaveData {
  version: number;
  bestScores: Record<string, number>;
  settings: Settings;
}

const DEFAULT: SaveData = {
  version: 1,
  bestScores: {},
  settings: { showLegend: false, colorblind: false, audioEnabled: true },
};

function load(): SaveData {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return { ...DEFAULT };
    const parsed = JSON.parse(raw) as Partial<SaveData>;
    return {
      version: 1,
      bestScores: parsed.bestScores ?? {},
      settings: { ...DEFAULT.settings, ...parsed.settings },
    };
  } catch {
    return { ...DEFAULT };
  }
}

function save(data: SaveData): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(data));
  } catch {
    // Persistence is best-effort; ignore quota/availability errors.
  }
}

export const getBestScore = (scenarioId: string): number | null =>
  load().bestScores[scenarioId] ?? null;

export function recordScore(scenarioId: string, score: number): void {
  const data = load();
  if (score > (data.bestScores[scenarioId] ?? -Infinity)) {
    data.bestScores[scenarioId] = score;
    save(data);
  }
}

export const getSettings = (): Settings => load().settings;

export function saveSettings(settings: Partial<Settings>): void {
  const data = load();
  data.settings = { ...data.settings, ...settings };
  save(data);
}
