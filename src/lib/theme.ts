import type { Theme } from '@shared/types';

const prefersLight = () => window.matchMedia('(prefers-color-scheme: light)');
let current: Theme = 'dark';

function paint() {
  const root = document.documentElement;
  const theme = current === 'system' ? (prefersLight().matches ? 'light' : 'dark') : current;
  if (root.dataset.theme !== theme) {
    // Every colour changes at once, so hold transitions for the swap. Otherwise the page smears between themes.
    const hold = document.createElement('style');
    hold.textContent = '*,*::before,*::after{transition:none !important}';
    document.head.append(hold);
    root.dataset.theme = theme;
    void root.offsetHeight; // apply the new colours while transitions are still off
    requestAnimationFrame(() => hold.remove());
  }
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme === 'light' ? '#FFFFFF' : '#080F1C');
}

/** What is on screen now, after "match my device" is resolved. */
export const shownTheme = (): 'light' | 'dark' => (document.documentElement.dataset.theme === 'light' ? 'light' : 'dark');

/** Applies a theme and remembers it for the next visit (public/theme.js reads it before first paint). */
export function applyTheme(theme: Theme): void {
  current = theme;
  try {
    localStorage.setItem('dp-theme', theme);
  } catch {
    // Private browsing may refuse storage. The account still remembers the choice.
  }
  paint();
}

export function watchSystemTheme(): void {
  prefersLight().addEventListener('change', () => current === 'system' && paint());
}
