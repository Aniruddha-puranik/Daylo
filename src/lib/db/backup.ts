import { z } from 'zod';
import { isISODate, todayISO } from '../dates';
import { db, newId, now } from './database';
import {
  checkinSchema,
  habitLogSchema,
  habitSchema,
  PROJECT_COLORS,
  projectSchema,
  sessionSchema,
  settingsSchema,
  taskSchema,
  type Habit,
  type HabitLog,
  type Project,
  type Session,
  type Task,
} from './schema';

export const BACKUP_VERSION = 2;

const backupSchema = z.object({
  app: z.literal('daylo'),
  version: z.literal(BACKUP_VERSION),
  exportedAt: z.number(),
  tasks: z.array(taskSchema),
  projects: z.array(projectSchema),
  habits: z.array(habitSchema),
  habitLogs: z.array(habitLogSchema),
  sessions: z.array(sessionSchema),
  /** Added after the first Daylo 2 backups, which import with none. */
  checkins: z.array(checkinSchema).default([]),
  settings: settingsSchema.nullable(),
});

export type Backup = z.infer<typeof backupSchema>;

export async function exportBackup(): Promise<Backup> {
  const [tasks, projects, habits, habitLogs, sessions, checkins, settings] = await Promise.all([
    db.tasks.toArray(),
    db.projects.toArray(),
    db.habits.toArray(),
    db.habitLogs.toArray(),
    db.sessions.toArray(),
    db.checkins.toArray(),
    db.settings.get('settings'),
  ]);
  return {
    app: 'daylo',
    version: BACKUP_VERSION,
    exportedAt: now(),
    tasks,
    projects,
    habits,
    habitLogs,
    sessions,
    checkins,
    settings: settings ?? null,
  };
}

export type ImportResult = { ok: true; tasks: number } | { ok: false; error: string };

/** Replaces everything with a backup. Validation runs before anything is touched, so a bad file changes nothing. */
export async function importBackup(json: string): Promise<ImportResult> {
  let raw: unknown;
  try {
    raw = JSON.parse(json);
  } catch {
    return { ok: false, error: 'That file is not valid JSON.' };
  }
  const parsed = backupSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, error: 'That file is not a Daylo 2 backup, or it is damaged.' };
  const data = parsed.data;
  await db.transaction('rw', db.tables, async () => {
    await Promise.all(db.tables.map((table) => table.clear()));
    await db.tasks.bulkAdd(data.tasks);
    await db.projects.bulkAdd(data.projects);
    await db.habits.bulkAdd(data.habits);
    await db.habitLogs.bulkAdd(data.habitLogs);
    await db.sessions.bulkAdd(data.sessions);
    await db.checkins.bulkAdd(data.checkins);
    if (data.settings) await db.settings.put(data.settings);
  });
  return { ok: true, tasks: data.tasks.filter((task) => task.deletedAt === null).length };
}

export async function eraseEverything(): Promise<void> {
  await db.transaction('rw', db.tables, async () => {
    await Promise.all(db.tables.map((table) => table.clear()));
  });
}

/** Removes tombstones older than `days`. Until sync exists nothing else needs them. */
export async function purgeDeleted(days = 30): Promise<void> {
  const cutoff = now() - days * 86_400_000;
  await Promise.all(
    [db.tasks, db.projects, db.habits, db.habitLogs, db.sessions].map((table) =>
      (table as typeof db.tasks).filter((row) => row.deletedAt !== null && row.deletedAt < cutoff).delete(),
    ),
  );
}

// ---------------------------------------------------------------------------------------------------------------
// One-time import of Daylo 1 data, which lived in localStorage under `daylo_*` keys.

const V1_DONE_KEY = 'daylo_v2_imported';

const v1TaskSchema = z.object({
  title: z.string(),
  done: z.boolean().optional(),
  priority: z.string().optional(),
  due: z.string().optional(),
  list: z.string().optional(),
});

function readJson(storage: Storage, key: string): unknown {
  try {
    const value = storage.getItem(key);
    return value === null ? null : JSON.parse(value);
  } catch {
    return null;
  }
}

export async function importFromV1(storage: Storage = window.localStorage): Promise<{ imported: number }> {
  if (storage.getItem(V1_DONE_KEY)) return { imported: 0 };
  const rawTasks = z.array(v1TaskSchema).safeParse(readJson(storage, 'daylo_tasks'));
  const habitNames = z.array(z.string()).safeParse(readJson(storage, 'daylo_habit_names'));
  const habitLog = z.record(z.string(), z.array(z.string())).safeParse(readJson(storage, 'daylo_habit_log'));
  const focus = z
    .array(z.object({ date: z.string(), minutes: z.number() }))
    .safeParse(readJson(storage, 'daylo_focus_sessions'));
  const name = readJson(storage, 'daylo_name');

  const hasData = rawTasks.success || habitNames.success || focus.success;
  if (!hasData || (await db.tasks.count()) > 0) {
    storage.setItem(V1_DONE_KEY, '1');
    return { imported: 0 };
  }

  const stamp = now();
  const meta = { createdAt: stamp, updatedAt: stamp, deletedAt: null };
  const projects = new Map<string, Project>();
  const tasks: Task[] = [];
  const today = todayISO();

  for (const [index, old] of (rawTasks.success ? rawTasks.data : []).entries()) {
    if (!old.title.trim()) continue;
    let projectId: string | null = null;
    const list = old.list?.trim();
    if (list && !/^inbox$/i.test(list)) {
      const key = list.toLowerCase();
      if (!projects.has(key)) {
        projects.set(key, {
          id: newId(),
          name: list.slice(0, 80),
          color: PROJECT_COLORS[projects.size % PROJECT_COLORS.length]!,
          order: stamp + projects.size,
          ...meta,
        });
      }
      projectId = projects.get(key)!.id;
    }
    const priority = old.priority === 'High' ? 1 : old.priority === 'Medium' ? 2 : old.priority === 'Low' ? 3 : 4;
    const due = old.due && isISODate(old.due) ? old.due : /^today$/i.test(old.due ?? '') ? today : null;
    tasks.push({
      id: newId(),
      title: old.title.trim().slice(0, 500),
      notes: '',
      steps: [],
      projectId,
      dueDate: due,
      dueTime: null,
      estimate: null,
      priority,
      repeat: null,
      seriesId: null,
      seriesAnchor: null,
      completedAt: old.done ? stamp : null,
      order: stamp + index,
      ...meta,
    });
  }

  const habits: Habit[] = (habitNames.success ? habitNames.data : [])
    .filter((habit) => habit.trim())
    .map((habit, index) => ({
      id: newId(),
      name: habit.trim().slice(0, 80),
      color: PROJECT_COLORS[index % PROJECT_COLORS.length]!,
      days: [0, 1, 2, 3, 4, 5, 6],
      target: 1,
      unit: '',
      archivedAt: null,
      order: stamp + index,
      ...meta,
    }));
  const habitIds = new Map(habits.map((habit) => [habit.name, habit.id]));
  const logs: HabitLog[] = [];
  for (const [date, names] of Object.entries(habitLog.success ? habitLog.data : {})) {
    if (!isISODate(date)) continue;
    for (const habitName of names) {
      const habitId = habitIds.get(habitName.trim());
      if (habitId) logs.push({ id: `${habitId}:${date}`, habitId, date, count: 1, ...meta });
    }
  }

  const sessions: Session[] = (focus.success ? focus.data : [])
    .filter((session) => isISODate(session.date) && session.minutes > 0)
    .map((session) => ({
      id: newId(),
      kind: 'focus' as const,
      date: session.date,
      startedAt: Date.parse(`${session.date}T12:00:00`) || stamp,
      minutes: Math.min(session.minutes, 24 * 60),
      taskId: null,
      label: null,
      ...meta,
    }));

  await db.transaction('rw', [db.tasks, db.projects, db.habits, db.habitLogs, db.sessions, db.settings], async () => {
    await db.projects.bulkAdd([...projects.values()]);
    await db.tasks.bulkAdd(tasks);
    await db.habits.bulkAdd(habits);
    await db.habitLogs.bulkPut(logs);
    await db.sessions.bulkAdd(sessions);
    if (typeof name === 'string' && name.trim()) {
      await db.settings.put(settingsSchema.parse({ id: 'settings', name: name.trim().slice(0, 60), onboarded: true }));
    }
  });
  storage.setItem(V1_DONE_KEY, '1');
  return { imported: tasks.length };
}
