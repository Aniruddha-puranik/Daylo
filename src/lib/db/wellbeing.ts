import { todayISO, type ISODate } from '../dates';
import { alive, db, newId, now } from './database';
import {
  checkinSchema,
  DEFAULT_SETTINGS,
  habitSchema,
  PROJECT_COLORS,
  sessionSchema,
  settingsSchema,
  type Checkin,
  type Habit,
  type ProjectColor,
  type Session,
  type Settings,
} from './schema';

// ---- habits ----

export async function createHabit(
  name: string,
  days: number[],
  color?: ProjectColor,
  goal: { target?: number; unit?: string } = {},
): Promise<Habit> {
  const stamp = now();
  const count = await db.habits.filter(alive).count();
  const habit = habitSchema.parse({
    id: newId(),
    name,
    days: [...new Set(days)].sort(),
    color: color ?? PROJECT_COLORS[count % PROJECT_COLORS.length],
    target: goal.target ?? 1,
    unit: goal.unit ?? '',
    archivedAt: null,
    order: stamp,
    createdAt: stamp,
    updatedAt: stamp,
    deletedAt: null,
  });
  await db.habits.add(habit);
  return habit;
}

export async function updateHabit(
  id: string,
  patch: Partial<Pick<Habit, 'name' | 'days' | 'color' | 'archivedAt' | 'target' | 'unit'>>,
) {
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

/** Sets how many times a habit was done on a day; 0 removes the log. One log per habit per day, so no duplicates. */
async function setHabitCount(habitId: string, date: ISODate, count: number): Promise<void> {
  const id = `${habitId}:${date}`;
  const stamp = now();
  const existing = await db.habitLogs.get(id);
  if (count <= 0) {
    if (existing && existing.deletedAt === null) await db.habitLogs.update(id, { deletedAt: stamp, updatedAt: stamp });
    return;
  }
  await db.habitLogs.put({
    id,
    habitId,
    date,
    count: Math.min(count, 99),
    createdAt: existing?.createdAt ?? stamp,
    updatedAt: stamp,
    deletedAt: null,
  });
}

const countOf = (log: { count?: number; deletedAt: number | null } | undefined) =>
  log && log.deletedAt === null ? (log.count ?? 1) : 0;

/**
 * Checks a habit off for a day, or un-checks it. For a counted habit, checking fills it to its goal and un-checking
 * clears the day. Returns whether the day is now done.
 */
export async function toggleHabit(habitId: string, date: ISODate, target = 1): Promise<boolean> {
  return db.transaction('rw', db.habitLogs, async () => {
    const done = countOf(await db.habitLogs.get(`${habitId}:${date}`)) >= target;
    await setHabitCount(habitId, date, done ? 0 : target);
    return !done;
  });
}

/** Adds (or with a negative step, removes) one for a counted habit, like one more glass of water. */
export async function stepHabit(habitId: string, date: ISODate, step: 1 | -1): Promise<number> {
  return db.transaction('rw', db.habitLogs, async () => {
    const next = Math.max(0, countOf(await db.habitLogs.get(`${habitId}:${date}`)) + step);
    await setHabitCount(habitId, date, next);
    return next;
  });
}

// ---- daily check-in ----

/** Saves part of a day's check-in (mood, energy or note), creating it on first use. */
export async function saveCheckin(
  date: ISODate,
  patch: Partial<Pick<Checkin, 'mood' | 'energy' | 'note'>>,
): Promise<void> {
  await db.transaction('rw', db.checkins, async () => {
    const stamp = now();
    const current = await db.checkins.get(date);
    await db.checkins.put(
      checkinSchema.parse({
        id: date,
        date,
        mood: null,
        energy: null,
        note: '',
        createdAt: stamp,
        deletedAt: null,
        ...current,
        ...patch,
        updatedAt: stamp,
      }),
    );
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
