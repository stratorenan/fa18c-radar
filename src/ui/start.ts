/** Title / start screen shown before the main menu. Browser-facing. */
import { el, clear, show } from './dom';

/**
 * Render the title screen. Invokes `onStart` once on the first key press or
 * pointer click (any button), then detaches its own listeners. The first
 * gesture also doubles as the user interaction needed to unlock audio.
 */
export function renderStart(overlay: HTMLElement, onStart: () => void): void {
  clear(overlay);
  show(overlay);

  const wrap = el('div', 'start');

  const logo = el('div', 'logo');
  logo.appendChild(el('span', 'top', 'F/A-18'));
  logo.appendChild(el('span', 'bottom', 'RADAR OPERATOR'));
  wrap.appendChild(logo);

  wrap.appendChild(el('p', 'start-sub', 'STUDY-LEVEL INTERCEPT TRAINER'));
  wrap.appendChild(el('p', 'prompt', 'PRESS ANY BUTTON TO START'));
  overlay.appendChild(wrap);

  let started = false;
  const go = (): void => {
    if (started) return;
    started = true;
    window.removeEventListener('keydown', go);
    window.removeEventListener('click', go);
    onStart();
  };
  window.addEventListener('keydown', go);
  window.addEventListener('click', go);
}
