import { beforeEach, describe, expect, it } from 'vitest';
import { db } from '@/lib/db/database';
import { eraseEverything, exportBackup, importBackup, importFromV1 } from '@/lib/db/backup';
import {
  addStep,
  completeTask,
  createProject,
  createTask,
  deleteProject,
  ensureProject,
  moveStep,
  removeStep,
  renameStep,
  restoreProject,
  toggleStep,
  uncompleteTask,
  updateTask,
} from '@/lib/db/tasks';
import { readSettings, saveCheckin, stepHabit, toggleHabit, createHabit, updateSettings } from '@/lib/db/wellbeing';
import { habitCounts, habitDays, habitStreak, selectFeelings, selectToday } from '@/lib/select';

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

describe('what is new', () => {
  it('treats settings saved before the note existed as not seen yet', async () => {
    await db.settings.put({ id: 'settings', onboarded: true, toured: true } as never);
    expect((await readSettings()).seenUpdate).toBe(0);
    expect((await readSettings()).focusFullscreen).toBe(true);
    await updateSettings({ seenUpdate: 1 });
    expect((await readSettings()).seenUpdate).toBe(1);
  });
});

describe('check-ins', () => {
  it('keeps one check-in per day and fills it in part by part', async () => {
    await saveCheckin('2026-12-16', { mood: 4 });
    await saveCheckin('2026-12-16', { energy: 2 });
    await saveCheckin('2026-12-16', { note: 'Long day, good talk with Sam' });
    await saveCheckin('2026-12-14', { mood: 2, energy: 3 });
    const all = await db.checkins.toArray();
    expect(all).toHaveLength(2);
    expect(await db.checkins.get('2026-12-16')).toMatchObject({
      mood: 4,
      energy: 2,
      note: 'Long day, good talk with Sam',
    });

    const week = ['2026-12-14', '2026-12-15', '2026-12-16', '2026-12-17'];
    const feelings = selectFeelings(all, week);
    expect(feelings.mood).toBe(3);
    expect(feelings.energy).toBe(2.5);
    expect(feelings.checkedIn).toBe(2);
    expect(feelings.days[1]).toEqual({ date: '2026-12-15', mood: null, energy: null, note: '' });
  });

  it('backs up check-ins and still imports backups made before them', async () => {
    await createTask({ title: 'Keep me' });
    await saveCheckin('2026-12-16', { mood: 5, energy: 5 });
    const backup = await exportBackup();
    expect(backup.checkins).toHaveLength(1);

    const { checkins: _checkins, ...older } = backup;
    expect((await importBackup(JSON.stringify(older))).ok).toBe(true);
    expect(await db.checkins.count()).toBe(0);
    expect(await db.tasks.count()).toBe(1);

    expect((await importBackup(JSON.stringify(backup))).ok).toBe(true);
    expect((await db.checkins.get('2026-12-16'))?.mood).toBe(5);
  });
});

describe('steps', () => {
  it('adds, ticks, renames, reorders and removes steps', async () => {
    const task = await createTask({ title: 'Move flat' });
    expect(task.steps).toEqual([]);
    const pack = (await addStep(task.id, '  Pack books  '))!;
    const van = (await addStep(task.id, 'Book a van'))!;
    expect(await addStep(task.id, '   ')).toBeNull();

    await toggleStep(task.id, pack);
    await moveStep(task.id, van, -1);
    let steps = (await db.tasks.get(task.id))!.steps;
    expect(steps.map((step) => [step.title, step.done])).toEqual([
      ['Book a van', false],
      ['Pack books', true],
    ]);

    await moveStep(task.id, van, -1); // already first: nothing moves
    await renameStep(task.id, van, 'Book a big van');
    await renameStep(task.id, pack, '  '); // clearing the text removes the step
    steps = (await db.tasks.get(task.id))!.steps;
    expect(steps.map((step) => step.title)).toEqual(['Book a big van']);
    await removeStep(task.id, van);
    expect((await db.tasks.get(task.id))!.steps).toEqual([]);
  });

  it('gives the next occurrence of a repeating task a fresh checklist', async () => {
    const task = await createTask({
      title: 'Weekly reset',
      dueDate: '2026-12-14',
      repeat: { freq: 'weekly', interval: 1, weekdays: [] },
    });
    const step = (await addStep(task.id, 'Clear desk'))!;
    await toggleStep(task.id, step);
    const { nextId } = await completeTask(task.id, '2026-12-14');
    const next = (await db.tasks.get(nextId!))!;
    expect(next.steps).toEqual([{ id: step, title: 'Clear desk', done: false }]);
    expect((await db.tasks.get(task.id))!.steps[0]!.done).toBe(true);
  });

  it('works on tasks saved before steps existed', async () => {
    const task = await createTask({ title: 'Old task' });
    const { steps: _steps, ...legacy } = task;
    await db.tasks.put(legacy as never);
    await addStep(task.id, 'First step');
    expect((await db.tasks.get(task.id))!.steps.map((step) => step.title)).toEqual(['First step']);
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
