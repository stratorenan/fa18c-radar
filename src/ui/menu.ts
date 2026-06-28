/** Scenario-selection menu overlay. Browser-facing. */
import { SCENARIOS } from '../scenarios/index';
import { getBestScore } from '../persistence/storage';
import { el, clear, show } from './dom';

export function renderMenu(overlay: HTMLElement, onSelect: (id: string) => void): void {
  clear(overlay);
  show(overlay);
  overlay.classList.add('menu-mode');

  // Big arcade game-title banner across the top of the landing page.
  const banner = el('div', 'menu-title');
  banner.appendChild(el('span', 'game-name', 'F/A-18 RADAR OPERATOR'));
  banner.appendChild(el('span', 'game-sub', 'STUDY-LEVEL INTERCEPT TRAINER'));
  overlay.appendChild(banner);

  const panel = el('div', 'panel');

  panel.appendChild(el('p', 'eyebrow', '// Mission Select'));

  const list = el('div', 'missions');
  for (const s of SCENARIOS) {
    const best = getBestScore(s.id);
    const tags = [s.difficulty, s.tutorial ? 'TUTORIAL' : null, best != null ? `BEST ${best}` : null]
      .filter(Boolean)
      .join('  ·  ');

    const btn = document.createElement('button');
    btn.className = 'mission';
    btn.appendChild(el('span', 'name', s.title));
    btn.appendChild(el('span', 'tags', tags));
    btn.addEventListener('click', () => onSelect(s.id));
    list.appendChild(btn);
  }
  panel.appendChild(list);

  panel.appendChild(el('p', 'hint', '> select a mission'));
  overlay.appendChild(panel);
}
