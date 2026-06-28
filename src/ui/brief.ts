/** Pre-mission brief overlay. Browser-facing. */
import { el, button, clear, show, objLabel } from './dom';
import type { Scenario } from '../sim/scenario';

export function renderBrief(
  overlay: HTMLElement,
  scenario: Scenario,
  onStart: () => void,
  onBack: () => void,
): void {
  clear(overlay);
  show(overlay);
  const panel = el('div', 'panel');
  panel.appendChild(el('p', 'eyebrow', '// Mission Brief'));
  panel.appendChild(el('h1', undefined, scenario.title));
  panel.appendChild(el('p', undefined, scenario.brief));

  const roe = `ROE: ${
    scenario.roe.requirePositiveId ? 'Positive ID required to engage' : 'Weapons free'
  }${scenario.roe.engageUnknown ? '' : '  ·  unknowns: hold fire'}`;
  panel.appendChild(el('p', undefined, roe));

  panel.appendChild(el('p', undefined, 'Objectives:'));
  const ul = el('ul');
  for (const o of scenario.objectives) ul.appendChild(el('li', undefined, objLabel(o.type)));
  panel.appendChild(ul);

  const row = el('div', 'row');
  row.appendChild(button('◀ Menu', onBack));
  row.appendChild(button('Start ▶', onStart));
  panel.appendChild(row);
  overlay.appendChild(panel);
}
