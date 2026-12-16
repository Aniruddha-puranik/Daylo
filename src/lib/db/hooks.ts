'use client';

import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useState } from 'react';
import { todayISO } from '../dates';
import { alive, db } from './database';
import { DEFAULT_SETTINGS, type Settings } from './schema';
import { readSettings } from './wellbeing';

/*
 * Live views of the database: components re-render when the data they read changes, in this tab or another.
 * Each returns `undefined` while the first read is in flight, so screens can show a skeleton instead of an
 * empty state that flickers.
 */

export const useTasks = () => useLiveQuery(() => db.tasks.toArray(), []);

export const useProjects = () =>
  useLiveQuery(async () => (await db.projects.filter(alive).toArray()).sort((a, b) => a.order - b.order), []);

export const useHabits = () =>
  useLiveQuery(
    async () =>
      (await db.habits.filter((habit) => alive(habit) && habit.archivedAt === null).toArray()).sort(
        (a, b) => a.order - b.order,
      ),
    [],
  );

export const useHabitLogs = (from: string) =>
  useLiveQuery(() => db.habitLogs.where('date').aboveOrEqual(from).toArray(), [from]);

export const useCheckins = (from: string) =>
  useLiveQuery(() => db.checkins.where('date').aboveOrEqual(from).toArray(), [from]);

/** A day's check-in: undefined while loading, null when there is none yet. */
export const useCheckin = (date: string) => useLiveQuery(async () => (await db.checkins.get(date)) ?? null, [date]);

export const useSessions = (from: string) =>
  useLiveQuery(() => db.sessions.where('date').aboveOrEqual(from).toArray(), [from]);

export function useSettings(): Settings {
  return useLiveQuery(readSettings, [], DEFAULT_SETTINGS);
}

/** Today's date, rolling over at midnight without a reload. */
export function useToday(): string {
  const [today, setToday] = useState(() => todayISO());
  useEffect(() => {
    const tick = () => setToday((current) => (current === todayISO() ? current : todayISO()));
    const id = window.setInterval(tick, 30_000);
    document.addEventListener('visibilitychange', tick);
    return () => {
      window.clearInterval(id);
      document.removeEventListener('visibilitychange', tick);
    };
  }, []);
  return today;
}
