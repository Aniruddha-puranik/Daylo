export type ThemeChoice = 'system' | 'light' | 'dark';

export const THEME_KEY = 'daylo-theme';

/** Runs before first paint (inlined in <head>) so a dark-mode user never sees a white flash. */
export const THEME_SCRIPT = `(function(){try{var t=localStorage.getItem('${THEME_KEY}');if(t!=='light'&&t!=='dark'){t=matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light'}document.documentElement.dataset.theme=t}catch(e){}})()`;

export function readTheme(): ThemeChoice {
  try {
    const value = localStorage.getItem(THEME_KEY);
    return value === 'light' || value === 'dark' ? value : 'system';
  } catch {
    return 'system';
  }
}

export function resolveTheme(choice: ThemeChoice): 'light' | 'dark' {
  if (choice !== 'system') return choice;
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

export function applyTheme(choice: ThemeChoice): void {
  try {
    if (choice === 'system') localStorage.removeItem(THEME_KEY);
    else localStorage.setItem(THEME_KEY, choice);
  } catch {
    // Private mode: the theme still applies for this visit.
  }
  const next = resolveTheme(choice);
  const root = document.documentElement;
  const swap = () => {
    root.dataset.theme = next;
    window.dispatchEvent(new Event('daylo:theme'));
  };
  // Crossfade the whole page between themes where the browser supports it and motion is welcome.
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (root.dataset.theme !== next && !calm && 'startViewTransition' in document) document.startViewTransition(swap);
  else swap();
}
