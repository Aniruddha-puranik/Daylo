'use client';

import { useEffect } from 'react';
import { formatTime, minutesOfDay, todayISO } from '@/lib/dates';
import type { Settings, Task } from '@/lib/db/schema';
import { notify } from '@/lib/notify';
import { playNotify } from '@/lib/sound';

const SENT_KEY = 'daylo-reminded';

/**
 * Reminds about timed tasks while Daylo is open (as a tab or an installed app).
 * Closed-app push needs a server to send it, which arrives with sync.
 */
export function useReminders(tasks: Task[] | undefined, settings: Settings) {
  useEffect(() => {
    if (!settings.reminders || !tasks) return;

    function check() {
      if (typeof Notification === 'undefined' || Notification.permission !== 'granted') return;
      const today = todayISO();
      const now = new Date();
      const minutes = now.getHours() * 60 + now.getMinutes();
      let sent: string[] = [];
      try {
        sent = JSON.parse(localStorage.getItem(SENT_KEY) ?? '[]') as string[];
      } catch {
        sent = [];
      }
      const due = tasks!.filter(
        (task) =>
          task.deletedAt === null &&
          task.completedAt === null &&
          task.dueDate === today &&
          task.dueTime !== null &&
          minutes >= minutesOfDay(task.dueTime) - settings.reminderLead &&
          minutes <= minutesOfDay(task.dueTime) + 30,
      );
      const fresh = due.filter((task) => !sent.includes(`${task.id}@${today}T${task.dueTime}`));
      for (const task of fresh) {
        void notify(task.title, `Due at ${formatTime(task.dueTime!, settings.hour12)}`, task.id);
        sent.push(`${task.id}@${today}T${task.dueTime}`);
      }
      if (fresh.length) {
        localStorage.setItem(SENT_KEY, JSON.stringify(sent.slice(-200)));
        if (settings.sounds) playNotify();
      }
    }

    check();
    const id = window.setInterval(check, 30_000);
    return () => window.clearInterval(id);
  }, [tasks, settings.reminders, settings.reminderLead, settings.hour12, settings.sounds]);
}
