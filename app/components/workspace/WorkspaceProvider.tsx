'use client';

import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import { useAutomationRunner } from '@/app/hooks/useAutomationRunner';
import { useFocusTimer } from '@/app/hooks/useFocusTimer';
import { useHydrationReminder } from '@/app/hooks/useHydrationReminder';
import { useNow } from '@/app/hooks/useNow';
import { DEFAULT_MODEL } from '@/lib/ai-models';
import { getWeekDays, toDateKey } from '@/lib/dates';
import {
  dashboardStats,
  isHabitChecked,
  toggleHabitCheckIn,
  upsertNote,
  type AppNotification,
  type Automation,
  type AutomationCadence,
  type FocusSession,
  type Goal,
  type HabitLog,
  type Note,
  type Priority,
  type Task,
} from '@/lib/productivity';
import { STORAGE_KEYS, clearStoredData, reloadPersistentState, usePersistentState } from '@/lib/storage';
import type { Section } from './navigation';

export type DialogState =
  { kind: 'task' } | { kind: 'habit' } | { kind: 'goal' } | { kind: 'automation' } | { kind: 'note'; note?: Note };

type NewTask = { title: string; priority?: Priority; due?: string; list?: string };
type NoteDraft = { id?: string; title: string; body: string };
type NewGoal = { title: string; detail: string; priority: Priority };
type NewAutomation = { title: string; time: string; cadence: AutomationCadence };

const MAX_NOTIFICATIONS = 50;
const NO_TASKS: Task[] = [];
const NO_NOTES: Note[] = [];
const NO_GOALS: Goal[] = [];
const NO_STRINGS: string[] = [];
const NO_HABIT_LOG: HabitLog = {};
const NO_SESSIONS: FocusSession[] = [];
const NO_AUTOMATIONS: Automation[] = [];
const NO_NOTIFICATIONS: AppNotification[] = [];

function useWorkspaceState() {
  // --- Navigation & transient UI ------------------------------------------------------------
  const [section, setSection] = useState<Section>('Landing');
  const [dialog, setDialog] = useState<DialogState | null>(null);
  const [toast, setToast] = useState('');
  const closeDialog = useCallback(() => setDialog(null), []);

  // --- Persisted data -----------------------------------------------------------------------
  const [tasks, setTasks] = usePersistentState(STORAGE_KEYS.tasks, NO_TASKS);
  const [notes, setNotes] = usePersistentState(STORAGE_KEYS.notes, NO_NOTES);
  const [goals, setGoals] = usePersistentState(STORAGE_KEYS.goals, NO_GOALS);
  const [habits, setHabits] = usePersistentState(STORAGE_KEYS.habits, NO_STRINGS);
  const [habitLog, setHabitLog] = usePersistentState(STORAGE_KEYS.habitLog, NO_HABIT_LOG);
  const [focusSessions, setFocusSessions] = usePersistentState(STORAGE_KEYS.focusSessions, NO_SESSIONS);
  const [automations, setAutomations] = usePersistentState(STORAGE_KEYS.automations, NO_AUTOMATIONS);
  const [notifications, setNotifications] = usePersistentState(STORAGE_KEYS.notifications, NO_NOTIFICATIONS);
  const [userName, setUserName] = usePersistentState(STORAGE_KEYS.userName, '');
  const [dark, setDark] = usePersistentState(STORAGE_KEYS.darkMode, false);
  const [model, setModel] = usePersistentState<string>(STORAGE_KEYS.model, DEFAULT_MODEL);
  const [hydrationEnabled, setHydrationEnabled] = usePersistentState(STORAGE_KEYS.hydrationEnabled, false);
  const [hydrationInterval, setHydrationInterval] = usePersistentState(STORAGE_KEYS.hydrationInterval, 60);

  // --- Time -----------------------------------------------------------------------------------
  const now = useNow();
  const todayKey = toDateKey(now);
  const week = useMemo(() => getWeekDays(new Date(`${todayKey}T00:00:00`)), [todayKey]);

  // --- Notifications ----------------------------------------------------------------------------
  /** Shows a toast and records the message in the notification inbox. */
  const notify = useCallback(
    (message: string) => {
      setToast(message);
      const entry: AppNotification = { id: crypto.randomUUID(), message, createdAt: Date.now(), read: false };
      setNotifications((current) => [entry, ...current].slice(0, MAX_NOTIFICATIONS));
    },
    [setNotifications],
  );

  // --- Tasks ----------------------------------------------------------------------------------
  const addTask = useCallback(
    ({ title, priority = 'Medium', due = 'Today · No time', list = 'Inbox' }: NewTask) => {
      const task: Task = { id: crypto.randomUUID(), title, done: false, priority, due, list };
      setTasks((current) => [task, ...current]);
    },
    [setTasks],
  );

  function saveNote({ id, title, body }: NoteDraft) {
    setNotes((current) => {
      const existing = current.find((note) => note.id === id);
      return upsertNote(current, {
        id: id ?? crypto.randomUUID(),
        title,
        body,
        tag: existing?.tag ?? 'Personal',
        date: existing?.date ?? 'Today',
        pinned: existing?.pinned ?? false,
      });
    });
  }

  function addGoal({ title, detail, priority }: NewGoal) {
    const goal: Goal = {
      id: crypto.randomUUID(),
      title,
      detail: detail || 'A goal worth making space for.',
      progress: 0,
      date: 'No target date',
      priority,
    };
    setGoals((current) => [...current, goal]);
  }

  // --- Habits ---------------------------------------------------------------------------------
  /** Returns false when a habit with that name already exists. */
  function addHabit(name: string): boolean {
    if (habits.some((habit) => habit.toLocaleLowerCase() === name.toLocaleLowerCase())) return false;
    setHabits((current) => [...current, name]);
    return true;
  }

  function removeHabit(name: string) {
    setHabits((current) => current.filter((habit) => habit !== name));
  }

  const isHabitDone = (habit: string, dateKey: string) => isHabitChecked(habitLog, dateKey, habit);
  const toggleHabitDay = (habit: string, dateKey: string) =>
    setHabitLog((current) => toggleHabitCheckIn(current, dateKey, habit));
  const todayCheckIns = habitLog[todayKey] ?? NO_STRINGS;

  // --- Focus ----------------------------------------------------------------------------------
  const [focusTaskId, setFocusTaskId] = useState('');
  const focusTimer = useFocusTimer((minutes) => {
    const session: FocusSession = { date: toDateKey(new Date()), minutes, taskId: focusTaskId || undefined };
    setFocusSessions((current) => [...current, session]);
  });
  const focusMinutesToday = focusSessions
    .filter((session) => session.date === todayKey)
    .reduce((sum, session) => sum + session.minutes, 0);

  // --- Automation & reminders -------------------------------------------------------------------
  function addAutomation({ title, time, cadence }: NewAutomation) {
    const rule: Automation = { id: crypto.randomUUID(), title, time, cadence, enabled: true };
    setAutomations((current) => [rule, ...current]);
  }

  useAutomationRunner(automations, setAutomations, (rule) => {
    addTask({ title: rule.title, due: 'Today · Automation', list: 'Automated' });
    notify(`Automation ran: ${rule.title}`);
  });

  useHydrationReminder(hydrationEnabled, hydrationInterval, notify);

  // --- Data management ----------------------------------------------------------------------------
  function clearAllData() {
    clearStoredData();
    reloadPersistentState();
    setFocusTaskId('');
    focusTimer.reset(25);
  }

  return {
    section,
    navigate: setSection,
    dialog,
    openDialog: setDialog,
    closeDialog,
    toast,
    showToast: setToast,
    notify,

    now,
    todayKey,
    week,

    tasks,
    setTasks,
    addTask,
    notes,
    setNotes,
    saveNote,
    goals,
    setGoals,
    addGoal,
    stats: dashboardStats(tasks, goals),

    habits,
    addHabit,
    removeHabit,
    habitLog,
    isHabitDone,
    toggleHabitDay,
    todayCheckIns,

    focusTimer,
    focusTaskId,
    setFocusTaskId,
    focusMinutesToday,
    focusSessions,

    automations,
    setAutomations,
    addAutomation,
    hydrationEnabled,
    setHydrationEnabled,
    hydrationInterval,
    setHydrationInterval,

    notifications,
    setNotifications,

    userName,
    setUserName,
    displayName: userName.trim() || 'there',
    dark,
    setDark,
    model,
    setModel,
    clearAllData,
  };
}

export type Workspace = ReturnType<typeof useWorkspaceState>;

const WorkspaceContext = createContext<Workspace | null>(null);

export function WorkspaceProvider({ children }: { children: ReactNode }) {
  const workspace = useWorkspaceState();
  return <WorkspaceContext.Provider value={workspace}>{children}</WorkspaceContext.Provider>;
}

export function useWorkspace(): Workspace {
  const workspace = useContext(WorkspaceContext);
  if (!workspace) throw new Error('useWorkspace must be used inside <WorkspaceProvider>.');
  return workspace;
}
