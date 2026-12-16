'use client';

import { useSyncExternalStore } from 'react';

/** The browser's "install this app" prompt, captured early so Settings can offer it later. */

type InstallEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }> };

let deferred: InstallEvent | null = null;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((listener) => listener());

if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    deferred = event as InstallEvent;
    emit();
  });
  window.addEventListener('appinstalled', () => {
    deferred = null;
    emit();
  });
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useInstallPrompt(): (() => Promise<boolean>) | null {
  const available = useSyncExternalStore(
    subscribe,
    () => deferred !== null,
    () => false,
  );
  if (!available) return null;
  return async () => {
    const event = deferred;
    if (!event) return false;
    await event.prompt();
    const { outcome } = await event.userChoice;
    deferred = null;
    emit();
    return outcome === 'accepted';
  };
}

export function isInstalled(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    // iOS home-screen apps report this instead.
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

/**
 * How Daylo can be installed here:
 * - installed: already running as an app;
 * - prompt: the browser offered its install prompt, so one tap installs;
 * - ios: iPhone and iPad have no prompt; it is Share, then Add to Home Screen;
 * - in-app: a browser inside another app (Instagram, Gmail, WhatsApp…), which cannot install web apps;
 * - menu: any other browser; its menu has Install app or Add to Home screen.
 */
export type InstallWay = 'installed' | 'prompt' | 'ios' | 'in-app' | 'menu';

const IN_APP = /FBAN|FBAV|FB_IAB|Instagram|Line\/|Snapchat|WhatsApp|GSA\/|; wv\)|MicroMessenger|LinkedInApp|Twitter/i;

export function installWay(userAgent = navigator.userAgent, maxTouchPoints = navigator.maxTouchPoints): InstallWay {
  if (isInstalled()) return 'installed';
  if (deferred) return 'prompt';
  if (IN_APP.test(userAgent)) return 'in-app';
  const ios = /iPad|iPhone|iPod/.test(userAgent) || (/Macintosh/.test(userAgent) && maxTouchPoints > 1);
  return ios ? 'ios' : 'menu';
}

/** The install route for this browser, updated when the browser's prompt arrives or the app is installed. */
export function useInstallWay(): InstallWay | null {
  return useSyncExternalStore(
    subscribe,
    () => installWay(),
    () => null,
  );
}
