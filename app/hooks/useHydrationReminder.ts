import { useEffect, useRef } from 'react';
import { STORAGE_KEYS } from '@/lib/storage';

const CHECK_INTERVAL_MS = 30_000;
const REMINDER_TEXT = 'Water break! Take a moment for a glass of water.';

/** Restart the reminder countdown from now. */
export function resetHydrationClock(): void {
  localStorage.setItem(STORAGE_KEYS.hydrationLastReminder, String(Date.now()));
}

export function clearHydrationClock(): void {
  localStorage.removeItem(STORAGE_KEYS.hydrationLastReminder);
}

/** Asks for browser notification permission, if it hasn't been decided yet. */
export async function requestNotificationPermission(): Promise<void> {
  if (!('Notification' in window) || Notification.permission !== 'default') return;
  try {
    await Notification.requestPermission();
  } catch {
    // Some browsers only allow the prompt from a direct user gesture.
  }
}

/** Fires `notify` every `intervalMinutes` while enabled, plus a system notification when permitted. */
export function useHydrationReminder(
  enabled: boolean,
  intervalMinutes: number,
  notify: (message: string) => void,
): void {
  const notifyRef = useRef(notify);
  useEffect(() => {
    notifyRef.current = notify;
  });

  useEffect(() => {
    if (!enabled) return;
    const id = window.setInterval(() => {
      const last = Number(localStorage.getItem(STORAGE_KEYS.hydrationLastReminder) || Date.now());
      if (Date.now() - last < intervalMinutes * 60_000) return;

      resetHydrationClock();
      notifyRef.current(REMINDER_TEXT);
      if ('Notification' in window && Notification.permission === 'granted') {
        new Notification('Daylo hydration reminder', { body: 'A little water break? Take a moment to hydrate.' });
      }
    }, CHECK_INTERVAL_MS);
    return () => window.clearInterval(id);
  }, [enabled, intervalMinutes]);
}
