export const PRIORITIES = ['High', 'Medium', 'Low'] as const;
export type Priority = (typeof PRIORITIES)[number];

export type Task = { id: string; title: string; done: boolean; priority: Priority; due: string; list: string };
export type Note = { id: string; title: string; body: string; tag: string; date: string; pinned: boolean };
export type Goal = { id: string; title: string; detail: string; progress: number; date: string; priority?: Priority };

/** Habit names checked in, keyed by local date (`YYYY-MM-DD`). */
export type HabitLog = Record<string, string[]>;
export type FocusSession = { date: string; minutes: number; taskId?: string };
export type AutomationCadence = 'daily' | 'weekdays';
export type Automation = {
  id: string;
  title: string;
  time: string;
  cadence: AutomationCadence;
  enabled: boolean;
  lastRun?: string;
};
export type AppNotification = { id: string; message: string; createdAt: number; read: boolean };

const matches = (haystack: string, query: string) => haystack.toLocaleLowerCase().includes(query);

export function filterTasks(tasks: Task[], query: string): Task[] {
  const q = query.trim().toLocaleLowerCase();
  return q ? tasks.filter((task) => matches(`${task.title} ${task.list} ${task.priority}`, q)) : tasks;
}

export function filterNotes(notes: Note[], query: string): Note[] {
  const q = query.trim().toLocaleLowerCase();
  return q ? notes.filter((note) => matches(`${note.title} ${note.body} ${note.tag}`, q)) : notes;
}

/** Stable sort, highest priority first. */
export function sortByPriority<T extends { priority?: Priority }>(items: T[]): T[] {
  const rank = (item: T) => PRIORITIES.indexOf(item.priority ?? 'Medium');
  return [...items].sort((a, b) => rank(a) - rank(b));
}

export function toggleTask(tasks: Task[], id: string): Task[] {
  return tasks.map((task) => (task.id === id ? { ...task, done: !task.done } : task));
}

export function deleteTask(tasks: Task[], id: string): Task[] {
  return tasks.filter((task) => task.id !== id);
}

export function upsertNote(notes: Note[], note: Note): Note[] {
  return notes.some((item) => item.id === note.id)
    ? notes.map((item) => (item.id === note.id ? note : item))
    : [note, ...notes];
}

export function deleteNote(notes: Note[], id: string): Note[] {
  return notes.filter((note) => note.id !== id);
}

export function addGoalProgress(goals: Goal[], id: string, amount = 5): Goal[] {
  return goals.map((goal) =>
    goal.id === id ? { ...goal, progress: Math.min(100, Math.max(0, goal.progress + amount)) } : goal,
  );
}

export function isHabitChecked(log: HabitLog, dateKey: string, habit: string): boolean {
  return log[dateKey]?.includes(habit) ?? false;
}

export function toggleHabitCheckIn(log: HabitLog, dateKey: string, habit: string): HabitLog {
  const day = new Set(log[dateKey]);
  if (day.has(habit)) day.delete(habit);
  else day.add(habit);

  const next = { ...log };
  if (day.size) next[dateKey] = [...day];
  else delete next[dateKey];
  return next;
}

export function dashboardStats(tasks: Task[], goals: Goal[]) {
  const complete = tasks.filter((task) => task.done).length;
  return {
    complete,
    total: tasks.length,
    percent: tasks.length ? Math.round((complete / tasks.length) * 100) : 0,
    highPriority: tasks.filter((task) => task.priority === 'High' && !task.done).length,
    goalProgress: goals.length ? Math.round(goals.reduce((sum, goal) => sum + goal.progress, 0) / goals.length) : 0,
  };
}

/**
 * Seconds left on the focus timer. Derived from the start timestamp rather than counted down,
 * so the timer stays correct across reloads and background-tab throttling.
 */
export function secondsRemaining(
  start: number | null,
  minutes: number,
  now: number,
  pausedRemaining?: number | null,
): number {
  const duration = pausedRemaining ?? minutes * 60;
  return start ? Math.max(0, duration - Math.floor((now - start) / 1000)) : duration;
}
