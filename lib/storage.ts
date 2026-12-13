import { useEffect, useRef, useState } from 'react';

/** Every key Daylo writes starts with this prefix, so backups and "clear data" can find them. */
export const STORAGE_PREFIX = 'daylo_';
export const AI_CACHE_PREFIX = `${STORAGE_PREFIX}ai_cache_`;

export const STORAGE_KEYS = {
  tasks: 'daylo_tasks',
  notes: 'daylo_notes',
  goals: 'daylo_goals',
  habits: 'daylo_habit_names',
  habitLog: 'daylo_habit_log',
  focusSessions: 'daylo_focus_sessions',
  timer: 'daylo_timer',
  automations: 'daylo_automations',
  notifications: 'daylo_notifications',
  hydrationEnabled: 'daylo_hydration_enabled',
  hydrationInterval: 'daylo_hydration_interval',
  hydrationLastReminder: 'daylo_hydration_last',
  userName: 'daylo_name',
  darkMode: 'daylo_dark',
  model: 'daylo_model',
  conversations: 'daylo_chats',
  activeConversation: 'daylo_active_chat',
  tourSeen: 'daylo_tour_seen',
  mindfulSessions: 'daylo_mindful_sessions',
  breathCues: 'daylo_breath_cues',
  ambientVolume: 'daylo_ambient_volume',
  legacyConversation: 'daylo_chat',
} as const;

const RELOAD_EVENT = 'daylo:storage-reload';

/**
 * Early builds seeded the workspace with sample content. Treat a stored value that still
 * contains that sample data as empty so returning users don't see placeholder items.
 */
function isLegacySampleData(key: string, value: unknown): boolean {
  if (!Array.isArray(value)) return false;
  const items = value as Array<{ id?: string; title?: string } | null>;
  switch (key) {
    case STORAGE_KEYS.tasks:
      return items.some((item) => item?.title === 'Review Q3 product roadmap');
    case STORAGE_KEYS.notes:
      return items.some((item) => item?.id === 'n1');
    case STORAGE_KEYS.goals:
      return items.some((item) => item?.id === 'g1' || item?.id === 'g2');
    default:
      return false;
  }
}

export function readStored<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (raw === null) return fallback;
    const value: unknown = JSON.parse(raw);
    return isLegacySampleData(key, value) ? fallback : (value as T);
  } catch {
    return fallback;
  }
}

export function writeStored(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Storage can be full or unavailable (e.g. Safari private mode); the in-memory state still works.
  }
}

export function storedKeys(prefix: string = STORAGE_PREFIX): string[] {
  return Object.keys(localStorage).filter((key) => key.startsWith(prefix));
}

export function clearStoredData(): void {
  storedKeys().forEach((key) => localStorage.removeItem(key));
}

/** Ask every mounted `usePersistentState` hook to re-read its value, e.g. after a backup import. */
export function reloadPersistentState(): void {
  window.dispatchEvent(new Event(RELOAD_EVENT));
}

/**
 * `useState` backed by localStorage. The first render always uses `initial` so server and client
 * markup match; the stored value is loaded right after mount and every change is written back.
 */
export function usePersistentState<T>(key: string, initial: T) {
  const initialRef = useRef(initial);
  const [value, setValue] = useState(initial);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    const load = () => setValue(readStored(key, initialRef.current));
    load();
    setHydrated(true);
    window.addEventListener(RELOAD_EVENT, load);
    return () => window.removeEventListener(RELOAD_EVENT, load);
  }, [key]);

  useEffect(() => {
    if (hydrated) writeStored(key, value);
  }, [key, value, hydrated]);

  return [value, setValue] as const;
}
