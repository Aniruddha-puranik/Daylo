import { Dexie, type EntityTable } from 'dexie';
import type { Checkin, Habit, HabitLog, Project, Session, Settings, Task } from './schema';

/**
 * IndexedDB via Dexie. Survives "clear cookies" far better than localStorage, holds far more,
 * and changes are observable with `useLiveQuery`.
 *
 * Schema changes: add a new `this.version(n)` block below the last one, with an `.upgrade()` for data
 * changes. Never edit an existing version.
 */
export class DayloDatabase extends Dexie {
  tasks!: EntityTable<Task, 'id'>;
  projects!: EntityTable<Project, 'id'>;
  habits!: EntityTable<Habit, 'id'>;
  habitLogs!: EntityTable<HabitLog, 'id'>;
  sessions!: EntityTable<Session, 'id'>;
  settings!: EntityTable<Settings, 'id'>;
  checkins!: EntityTable<Checkin, 'id'>;

  constructor(name = 'daylo') {
    super(name);
    this.version(1).stores({
      tasks: 'id, projectId, dueDate, completedAt, seriesId, updatedAt',
      projects: 'id, order, updatedAt',
      habits: 'id, order, updatedAt',
      habitLogs: 'id, habitId, date, updatedAt',
      sessions: 'id, kind, date, updatedAt',
      settings: 'id',
    });
    // v2: daily check-ins (mood, energy, a journal line).
    this.version(2).stores({ checkins: 'id, date, updatedAt' });
  }
}

export const db = new DayloDatabase();

export const now = () => Date.now();

export function newId(): string {
  return crypto.randomUUID();
}

export const alive = <T extends { deletedAt: number | null }>(record: T) => record.deletedAt === null;
