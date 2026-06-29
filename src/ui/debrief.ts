/** Post-mission debrief overlay. Browser-facing. */
import { el, button, clear, show, objLabel } from './dom';
import type { ScoreRecord } from '../sim/scoring';

export function renderDebrief(
  overlay: HTMLElement,
  score: ScoreRecord,
  onRetry: () => void,
  onMenu: () => void,
): void {
  clear(overlay);
  show(overlay);
  const panel = el('div', 'panel');
  panel.appendChild(el('p', 'eyebrow', '// Debrief'));
  const title =
    score.outcome === 'WIN'
      ? 'MISSION COMPLETE'
      : score.outcome === 'LOSE'
        ? 'SHOT DOWN'
        : 'TIME EXPIRED';
  panel.appendChild(el('h1', score.outcome === 'LOSE' ? 'lose' : 'win', title));
  if (score.outcome === 'LOSE') {
    panel.appendChild(el('p', undefined, 'You were shot down and ejected.'));
  }
  panel.appendChild(el('p', undefined, `Score: ${score.totalScore}`));

  const ul = el('ul');
  for (const r of score.perObjective) {
    ul.appendChild(el('li', undefined, `${r.passed ? 'PASS' : 'FAIL'} — ${objLabel(r.type)} (${r.points})`));
  }
  panel.appendChild(ul);

  const m = score.metrics;
  panel.appendChild(
    el(
      'p',
      undefined,
      `Intercepts ${m.intercepts}  ·  weapons used ${m.weaponsUsed}  ·  fratricide ${m.fratricideCount}  ·  ID ${m.idAccuracyPct}%  ·  survived ${m.survived ? 'yes' : 'no'}`,
    ),
  );

  const row = el('div', 'row');
  row.appendChild(button('◀ Menu', onMenu));
  row.appendChild(button('Retry ▶', onRetry));
  panel.appendChild(row);
  overlay.appendChild(panel);
}
