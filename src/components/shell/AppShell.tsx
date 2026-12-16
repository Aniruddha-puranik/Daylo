'use client';

import { useEffect, useMemo } from 'react';
import { TimerProvider } from '@/components/focus/TimerProvider';
import { PageTransition } from '@/components/motion/PageTransition';
import { TaskDetailProvider } from '@/components/tasks/TaskDetailProvider';
import { ToastProvider, useToast } from '@/components/ui/Toast';
import { importFromV1, purgeDeleted } from '@/lib/db/backup';
import { useProjects, useSettings, useTasks, useToday } from '@/lib/db/hooks';
import { countOpen } from '@/lib/select';
import '@/lib/install';
import { applyTheme, readTheme } from '@/lib/theme';
import { PaletteProvider } from './CommandPalette';
import { Ambient } from './Ambient';
import { MobileNav } from './MobileNav';
import { Sidebar } from './Sidebar';
import { Tour } from './Tour';
import { warmSounds } from '@/lib/sound';
import { useReminders } from './useReminders';
import styles from './AppShell.module.css';

function Frame({ children }: { children: React.ReactNode }) {
  const tasks = useTasks();
  const projects = useProjects();
  const settings = useSettings();
  const today = useToday();
  const toast = useToast();
  const counts = useMemo(() => countOpen(tasks ?? [], today), [tasks, today]);

  useReminders(tasks, settings);

  useEffect(() => {
    void importFromV1().then(({ imported }) => {
      if (imported > 0) toast.show(`Welcome back. ${imported} tasks were brought over from Daylo 1.`);
    });
    void purgeDeleted();
    // Fetch the small UI sounds once the page has settled, so the first chime plays without a delay.
    const warm = window.setTimeout(warmSounds, 4000);

    // Follow the system theme live when the user has not picked one.
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = () => readTheme() === 'system' && applyTheme('system');
    media.addEventListener('change', onChange);

    if (!('serviceWorker' in navigator)) {
      // No offline support in this browser.
    } else if (process.env.NODE_ENV === 'production') {
      void navigator.serviceWorker.register('/sw.js', { scope: '/', updateViaCache: 'none' });
    } else {
      // A worker left over from a production run on this address would serve stale code during development.
      void navigator.serviceWorker.getRegistrations().then((registrations) => {
        if (!registrations.length) return;
        void Promise.all(registrations.map((registration) => registration.unregister()))
          .then(() => caches.keys())
          .then((keys) => Promise.all(keys.map((key) => caches.delete(key))))
          .then(() => window.location.reload());
      });
    }
    return () => {
      window.clearTimeout(warm);
      media.removeEventListener('change', onChange);
    };
  }, [toast]);

  return (
    <div className={styles.shell}>
      <Ambient />
      <a href="#main" className="skip-link">
        Skip to content
      </a>
      <div className={styles.sidebar}>
        <Sidebar projects={projects} counts={counts} />
      </div>
      <main id="main" className={styles.main} tabIndex={-1}>
        <div className={styles.content}>
          <PageTransition>{children}</PageTransition>
        </div>
      </main>
      <div className={styles.mobile}>
        <MobileNav projects={projects} />
      </div>
      {/* Once, right after the welcome card (and again whenever it is replayed from Settings). */}
      {settings.onboarded && !settings.toured && <Tour />}
    </div>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  return (
    <ToastProvider>
      <TimerProvider>
        <TaskDetailProvider>
          <PaletteProvider>
            <Frame>{children}</Frame>
          </PaletteProvider>
        </TaskDetailProvider>
      </TimerProvider>
    </ToastProvider>
  );
}
