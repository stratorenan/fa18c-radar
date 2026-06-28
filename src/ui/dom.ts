/** Small DOM helpers for the menu/brief/debrief overlays. Browser-facing. */

export function el(tag: string, className?: string, text?: string): HTMLElement {
  const e = document.createElement(tag);
  if (className) e.className = className;
  if (text != null) e.textContent = text;
  return e;
}

export function button(text: string, onClick: () => void): HTMLButtonElement {
  const b = document.createElement('button');
  b.textContent = text;
  b.addEventListener('click', onClick);
  return b;
}

export function clear(overlay: HTMLElement): void {
  overlay.innerHTML = '';
  overlay.classList.remove('menu-mode');
}

export function show(overlay: HTMLElement): void {
  overlay.style.display = 'flex';
}

export function hide(overlay: HTMLElement): void {
  overlay.style.display = 'none';
}

/** Human-readable objective label. */
export function objLabel(type: string): string {
  switch (type) {
    case 'DETECT_ALL_HOSTILES':
      return 'Detect all hostiles';
    case 'ID_CONTACTS':
      return 'Identify all hostiles';
    case 'KILL_HOSTILES':
      return 'Destroy all hostiles';
    case 'NO_FRATRICIDE':
      return 'No fratricide';
    case 'SURVIVE':
      return 'Survive';
    default:
      return type;
  }
}
