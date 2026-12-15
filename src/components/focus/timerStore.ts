import { initialTimer, type TimerState } from '@/lib/timer';

/**
 * The timer's state lives in localStorage, read through `useSyncExternalStore`: it survives reloads, stays in
 * step across tabs, and renders the same on the server and on first paint (null = not started).
 */

const KEY = 'daylo-timer';
const listeners = new Set<() => void>();
let current: TimerState | null | undefined;

function read(): TimerState | null {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    return { ...initialTimer({ focus: 25, short: 5, long: 15 }), ...(JSON.parse(raw) as Partial<TimerState>) };
  } catch {
    return null;
  }
}

export const timerStore = {
  subscribe(listener: () => void) {
    listeners.add(listener);
    const onStorage = (event: StorageEvent) => {
      if (event.key !== KEY) return;
      current = read();
      listener();
    };
    window.addEventListener('storage', onStorage);
    return () => {
      listeners.delete(listener);
      window.removeEventListener('storage', onStorage);
    };
  },
  get(): TimerState | null {
    if (current === undefined) current = read();
    return current;
  },
  set(next: TimerState) {
    current = next;
    try {
      localStorage.setItem(KEY, JSON.stringify(next));
    } catch {
      // Storage full or blocked: the timer still works for this visit.
    }
    listeners.forEach((listener) => listener());
  },
};
