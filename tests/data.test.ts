import { beforeEach, describe, expect, it } from 'vitest';
import { db } from '@/lib/db/database';
import { eraseEverything, exportBackup, importBackup, importFromV1 } from '@/lib/db/backup';
import {
  completeTask,
  createProject,
  createTask,
  deleteProject,
  ensureProject,
  restoreProject,
  uncompleteTask,
  updateTask,
} from '@/lib/db/tasks';
import { readSettings, stepHabit, toggleHabit, createHabit, updateSettings } from '@/lib/db/wellbeing';
import { habitCounts, habitDays, habitStreak, selectToday } from '@/lib/select';

beforeEach(async () => {
  await eraseEverything();
  localStorage.clear();
});

const weekdays = { freq: 'weekly' as const, interval: 1, weekdays: [1, 2, 3, 4, 5] };

describe('tasks', () => {
  it('rejects invalid tasks', async () => {
    await expect(createTask({ title: '   ' })).rejects.toThrow();
    await expect(createTask({ title: 'x', dueDate: '2026-02-30' })).rejects.toThrow();
  });

  it('creates the next occurrence when a repeating task is completed, and undo removes it', async () => {
    const task = await createTask({ title: 'Standup', dueDate: '2026-12-18', repeat: weekdays });
    const { nextId } = await completeTask(task.id, '2026-12-18');
    const next = await db.tasks.get(nextId!);
    expect(next).toMatchObject({ title: 'Standup', dueDate: '2026-12-21', completedAt: null, seriesId: task.seriesId });

    await uncompleteTask(task.id, nextId);
    expect((await db.tasks.get(task.id))?.completedAt).toBeNull();
    expect((await db.tasks.get(nextId!))?.deletedAt).not.toBeNull();
  });

  it('skips missed occurrences when a repeating task is finished late', async () => {
    const task = await createTask({
      title: 'Stretch',
      dueDate: '2026-12-01',
      repeat: { freq: 'daily', interval: 1, weekdays: [] },
    });
    const { nextId } = await completeTask(task.id, '2026-12-15');
    expect((await db.tasks.get(nextId!))?.dueDate).toBe('2026-12-15');
  });

  it('keeps the monthly anchor through short months', async () => {
    const task = await createTask({
      title: 'Rent',
      dueDate: '2027-01-31',
      repeat: { freq: 'monthly', interval: 1, weekdays: [] },
    });
    const first = await completeTask(task.id, '2027-01-31');
    expect((await db.tasks.get(first.nextId!))?.dueDate).toBe('2027-02-28');
    const second = await completeTask(first.nextId!, '2027-02-28');
    expect((await db.tasks.get(second.nextId!))?.dueDate).toBe('2027-03-31');
  });

  it('starts a series when repeat is turned on later', async () => {
    const task = await createTask({ title: 'Water', dueDate: '2026-12-15' });
    await updateTask(task.id, { repeat: { freq: 'daily', interval: 2, weekdays: [] } });
    const updated = await db.tasks.get(task.id);
    expect(updated?.seriesId).toBeTruthy();
    expect(updated?.seriesAnchor).toBe('2026-12-15');
  });
});

describe('projects', () => {
  it('finds projects by name ignoring case, creating them when missing', async () => {
    const created = await ensureProject('side-project');
    expect(created.name).toBe('Side project');
    expect((await ensureProject('SIDE PROJECT')).id).toBe(created.id);
  });

  it('deletes a project with its tasks and undoes exactly that delete', async () => {
    const project = await createProject('Work');
    const kept = await createTask({ title: 'Kept', projectId: project.id });
    const earlier = await createTask({ title: 'Deleted earlier', projectId: project.id });
    await db.tasks.update(earlier.id, { deletedAt: 1 });

    const stamp = await deleteProject(project.id);
    expect((await db.tasks.get(kept.id))?.deletedAt).toBe(stamp);

    await restoreProject(project.id, stamp);
    expect((await db.tasks.get(kept.id))?.deletedAt).toBeNull();
    expect((await db.tasks.get(earlier.id))?.deletedAt).toBe(1);
  });
});

describe('habits and settings', () => {
  it('counts a habit toward its daily goal, one tap at a time', async () => {
    const water = await createHabit('Water', [0, 1, 2, 3, 4, 5, 6], 'sky', { target: 8, unit: 'glasses' });
    const day = '2026-12-16';
    for (let glass = 0; glass < 7; glass++) await stepHabit(water.id, day, 1);
    let logs = await db.habitLogs.toArray();
    expect(habitCounts(logs).get(water.id)?.get(day)).toBe(7);
    expect(habitDays(logs, [water]).get(water.id)?.has(day)).toBe(false);

    await stepHabit(water.id, day, 1);
    logs = await db.habitLogs.toArray();
    expect(habitDays(logs, [water]).get(water.id)?.has(day)).toBe(true);
    expect(logs).toHaveLength(1);

    // Removing one undoes completion; removing all clears the day.
    await stepHabit(water.id, day, -1);
    expect(
      habitDays(await db.habitLogs.toArray(), [water])
        .get(water.id)
        ?.has(day),
    ).toBe(false);
    for (let glass = 0; glass < 10; glass++) await stepHabit(water.id, day, -1);
    expect(
      habitCounts(await db.habitLogs.toArray())
        .get(water.id)
        ?.has(day),
    ).toBeFalsy();

    // Checking it off on the Habits grid fills it to the goal, and again clears it.
    expect(await toggleHabit(water.id, day, 8)).toBe(true);
    expect(
      habitCounts(await db.habitLogs.toArray())
        .get(water.id)
        ?.get(day),
    ).toBe(8);
    expect(await toggleHabit(water.id, day, 8)).toBe(false);
  });

  it('treats logs from before counted habits as done once', () => {
    const legacy = {
      id: 'h:2026-12-15',
      habitId: 'h',
      date: '2026-12-15',
      createdAt: 1,
      updatedAt: 1,
      deletedAt: null,
    };
    expect(
      habitDays([legacy as never], [{ id: 'h', target: 1 }])
        .get('h')
        ?.has('2026-12-15'),
    ).toBe(true);
  });

  it('toggles one log per day and counts streaks over planned days', async () => {
    const habit = await createHabit('Read', [1, 2, 3, 4, 5]);
    expect(await toggleHabit(habit.id, '2026-12-15')).toBe(true);
    expect(await toggleHabit(habit.id, '2026-12-15')).toBe(false);
    expect(await toggleHabit(habit.id, '2026-12-15')).toBe(true);
    expect(await db.habitLogs.count()).toBe(1);

    const old = { ...habit, createdAt: Date.parse('2026-12-01T00:00:00') };
    // Fri 11, Mon 14, Tue 15 done; the weekend is not planned.
    expect(habitStreak(old, new Set(['2026-12-11', '2026-12-14', '2026-12-15']), '2026-12-15')).toBe(3);
    // Today not done yet: the streak still stands.
    expect(habitStreak(old, new Set(['2026-12-11', '2026-12-14']), '2026-12-15')).toBe(2);
    // A missed planned day breaks it.
    expect(habitStreak(old, new Set(['2026-12-10', '2026-12-14']), '2026-12-15')).toBe(1);
  });

  it('fills defaults and validates settings', async () => {
    expect((await readSettings()).focusMinutes).toBe(25);
    await updateSettings({ focusMinutes: 50 });
    expect((await readSettings()).focusMinutes).toBe(50);
    await expect(updateSettings({ focusMinutes: 1 })).rejects.toThrow();
  });
});

describe('backup and v1 import', () => {
  it('round-trips a backup and rejects a bad file without touching data', async () => {
    await createTask({ title: 'Keep me', dueDate: '2026-12-15' });
    const backup = JSON.stringify(await exportBackup());
    expect(await importBackup('{"app":"other"}')).toMatchObject({ ok: false });
    expect(await db.tasks.count()).toBe(1);
    await eraseEverything();
    expect(await importBackup(backup)).toEqual({ ok: true, tasks: 1 });
    expect(selectToday(await db.tasks.toArray(), '2026-12-15').due[0]?.title).toBe('Keep me');
  });

  it('imports Daylo 1 data once', async () => {
    localStorage.setItem(
      'daylo_tasks',
      JSON.stringify([
        { id: 'a', title: 'Old task', done: false, priority: 'High', due: 'Today', list: 'Work' },
        { id: 'b', title: 'Done task', done: true, priority: 'Low', due: '', list: 'Inbox' },
      ]),
    );
    localStorage.setItem('daylo_habit_names', JSON.stringify(['Walk']));
    localStorage.setItem('daylo_habit_log', JSON.stringify({ '2026-12-14': ['Walk'] }));
    localStorage.setItem('daylo_focus_sessions', JSON.stringify([{ date: '2026-12-14', minutes: 25 }]));
    localStorage.setItem('daylo_name', JSON.stringify('Ani'));

    expect(await importFromV1(localStorage)).toEqual({ imported: 2 });
    const tasks = await db.tasks.toArray();
    expect(tasks.find((task) => task.title === 'Old task')).toMatchObject({ priority: 1, completedAt: null });
    expect((await db.projects.toArray()).map((project) => project.name)).toEqual(['Work']);
    expect(await db.habitLogs.count()).toBe(1);
    expect(await db.sessions.count()).toBe(1);
    expect((await readSettings()).name).toBe('Ani');

    expect(await importFromV1(localStorage)).toEqual({ imported: 0 });
    expect(await db.tasks.count()).toBe(2);
  });
});
