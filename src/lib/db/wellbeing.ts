import { todayISO, type ISODate } from '../dates';
import { alive, db, newId, now } from './database';
import {
  DEFAULT_SETTINGS,
  habitSchema,
  PROJECT_COLORS,
  sessionSchema,
  settingsSchema,
  type Habit,
  type ProjectColor,
  type Session,
  type Settings,
} from './schema';

// ---- habits ----

export async function createHabit(name: string, days: number[], color?: ProjectColor): Promise<Habit> {
  const stamp = now();
  const count = await db.habits.filter(alive).count();
  const habit = habitSchema.parse({
    id: newId(),
    name,
    days: [...new Set(days)].sort(),
    color: color ?? PROJECT_COLORS[count % PROJECT_COLORS.length],
    archivedAt: null,
    order: stamp,
    createdAt: stamp,
    updatedAt: stamp,
    deletedAt: null,
  });
  await db.habits.add(habit);
  return habit;
}

export async function updateHabit(id: string, patch: Partial<Pick<Habit, 'name' | 'days' | 'color' | 'archivedAt'>>) {
  const current = await db.habits.get(id);
  if (!current) return;
  await db.habits.put(habitSchema.parse({ ...current, ...patch, updatedAt: now() }));
}

export async function deleteHabit(id: string): Promise<void> {
  const stamp = now();
  await db.habits.update(id, { deletedAt: stamp, updatedAt: stamp });
}

export async function restoreHabit(id: string): Promise<void> {
  await db.habits.update(id, { deletedAt: null, updatedAt: now() });
}

/** Checks a habit off for a day, or un-checks it. One log per habit per day, keyed so it can never duplicate. */
export async function toggleHabit(habitId: string, date: ISODate): Promise<boolean> {
  const id = `${habitId}:${date}`;
  return db.transaction('rw', db.habitLogs, async () => {
    const stamp = now();
    const existing = await db.habitLogs.get(id);
    if (existing && existing.deletedAt === null) {
      await db.habitLogs.update(id, { deletedAt: stamp, updatedAt: stamp });
      return false;
    }
    if (existing) await db.habitLogs.update(id, { deletedAt: null, updatedAt: stamp });
    else await db.habitLogs.add({ id, habitId, date, createdAt: stamp, updatedAt: stamp, deletedAt: null });
    return true;
  });
}

// ---- focus and breathing sessions ----

export async function logSession(
  session: Pick<Session, 'kind' | 'minutes'> & Partial<Pick<Session, 'taskId' | 'label' | 'startedAt'>>,
): Promise<Session> {
  const stamp = now();
  const startedAt = session.startedAt ?? stamp - session.minutes * 60_000;
  const record = sessionSchema.parse({
    id: newId(),
    kind: session.kind,
    minutes: Math.round(session.minutes * 10) / 10,
    taskId: session.taskId ?? null,
    label: session.label ?? null,
    startedAt,
    date: todayISO(new Date(startedAt)),
    createdAt: stamp,
    updatedAt: stamp,
    deletedAt: null,
  });
  await db.sessions.add(record);
  return record;
}

// ---- settings ----

export async function readSettings(): Promise<Settings> {
  const stored = await db.settings.get('settings');
  const parsed = settingsSchema.safeParse(stored ?? { id: 'settings' });
  return parsed.success ? parsed.data : DEFAULT_SETTINGS;
}

export async function updateSettings(patch: Partial<Omit<Settings, 'id' | 'updatedAt'>>): Promise<void> {
  await db.transaction('rw', db.settings, async () => {
    const current = await readSettings();
    await db.settings.put(settingsSchema.parse({ ...current, ...patch, updatedAt: now() }));
  });
}
