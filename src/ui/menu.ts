/** Scenario-selection menu overlay. Browser-facing. */
import { SCENARIOS } from '../scenarios/index';
import { getBestScore } from '../persistence/storage';
import { el, button, clear, show } from './dom';

export function renderMenu(overlay: HTMLElement, onSelect: (id: string) => void): void {
  clear(overlay);
  show(overlay);
  const panel = el('div', 'panel');
  panel.appendChild(el('h1', undefined, 'F/A-18 RADAR OPERATOR'));
  panel.appendChild(el('p', undefined, 'Study-level intercept trainer. Select a scenario:'));

  for (const s of SCENARIOS) {
    const best = getBestScore(s.id);
    const tags = [s.difficulty, s.tutorial ? 'tutorial' : null, best != null ? `best ${best}` : null]
      .filter(Boolean)
      .join('  ·  ');
    const b = button(`${s.title}   ( ${tags} )`, () => onSelect(s.id));
    b.style.display = 'block';
    b.style.width = '100%';
    b.style.marginBottom = '8px';
    panel.appendChild(b);
  }
  overlay.appendChild(panel);
}
