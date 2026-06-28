/** Main-menu (category select) and category (scenario list) overlays. Browser-facing. */
import { SCENARIOS, type ScenarioCategory } from '../scenarios/index';
import { getBestScore } from '../persistence/storage';
import { el, button, clear, show } from './dom';

interface CategoryDef {
  id: ScenarioCategory;
  label: string;
  blurb: string;
}

/** Display order, labels, and blurbs for the main-menu categories. */
const CATEGORIES: CategoryDef[] = [
  { id: 'training', label: 'Training', blurb: 'Guided radar drills & familiarization' },
  { id: 'mission', label: 'Missions', blurb: 'Tactical intercept scenarios' },
];

/** Big game-title banner shown at the top of every menu page. */
function titleBanner(): HTMLElement {
  const banner = el('div', 'menu-title');
  banner.appendChild(el('span', 'game-name', 'F/A-18 RADAR OPERATOR'));
  banner.appendChild(el('span', 'game-sub', 'STUDY-LEVEL INTERCEPT TRAINER'));
  return banner;
}

/** Main menu: pick a category (Training / Missions). */
export function renderMenu(
  overlay: HTMLElement,
  onSelectCategory: (category: ScenarioCategory) => void,
): void {
  clear(overlay);
  show(overlay);
  overlay.classList.add('menu-mode');
  overlay.appendChild(titleBanner());

  const panel = el('div', 'panel');
  panel.appendChild(el('p', 'eyebrow', '// Main Menu'));

  const list = el('div', 'missions');
  for (const cat of CATEGORIES) {
    const count = SCENARIOS.filter((s) => s.category === cat.id).length;
    const btn = document.createElement('button');
    btn.className = 'mission cat-btn';
    btn.appendChild(el('span', 'name', cat.label));
    btn.appendChild(el('span', 'blurb', cat.blurb));
    btn.appendChild(el('span', 'tags', `${count} ${count === 1 ? 'SCENARIO' : 'SCENARIOS'}`));
    btn.addEventListener('click', () => onSelectCategory(cat.id));
    list.appendChild(btn);
  }
  panel.appendChild(list);

  panel.appendChild(el('p', 'hint', '> select a category'));
  overlay.appendChild(panel);
}

/** Category page: list the scenarios within one category, with a back action. */
export function renderCategory(
  overlay: HTMLElement,
  category: ScenarioCategory,
  onSelect: (id: string) => void,
  onBack: () => void,
): void {
  clear(overlay);
  show(overlay);
  overlay.classList.add('menu-mode');
  overlay.appendChild(titleBanner());

  const def = CATEGORIES.find((c) => c.id === category);
  const label = def?.label ?? category;

  const panel = el('div', 'panel');
  panel.appendChild(el('p', 'eyebrow', `// ${label}`));

  const list = el('div', 'missions');
  for (const s of SCENARIOS.filter((x) => x.category === category)) {
    const best = getBestScore(s.id);
    // Skip the difficulty chip when it just repeats the category header.
    const showDifficulty = s.difficulty.toUpperCase() !== label.toUpperCase();
    const tags = [
      showDifficulty ? s.difficulty : null,
      s.tutorial ? 'TUTORIAL' : null,
      best != null ? `BEST ${best}` : null,
    ]
      .filter(Boolean)
      .join('  ·  ');

    const btn = document.createElement('button');
    btn.className = 'mission';
    btn.appendChild(el('span', 'name', s.title));
    if (tags) btn.appendChild(el('span', 'tags', tags));
    btn.addEventListener('click', () => onSelect(s.id));
    list.appendChild(btn);
  }
  panel.appendChild(list);

  const row = el('div', 'row');
  row.appendChild(button('◀ Back', onBack));
  panel.appendChild(row);
  overlay.appendChild(panel);
}
