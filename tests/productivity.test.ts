import { describe, expect, it } from 'vitest';
import {
  addGoalProgress,
  dashboardStats,
  deleteNote,
  deleteTask,
  filterNotes,
  filterTasks,
  secondsRemaining,
  sortByPriority,
  toggleHabitCheckIn,
  toggleTask,
  upsertNote,
  type Goal,
  type Note,
  type Task,
} from '../lib/productivity';
import { exportWorkspaceData, importWorkspaceData } from '../lib/backup';
import { playFocusChime } from '../lib/audio';
import { getWeekDays, greetingFor } from '../lib/dates';

const tasks: Task[] = [
  { id: '1', title: 'Review roadmap', done: false, priority: 'High', due: 'Today', list: 'Work' },
  { id: '2', title: 'Read a chapter', done: true, priority: 'Low', due: 'Today', list: 'Personal' },
];
const notes: Note[] = [
  { id: 'n1', title: 'Idea', body: 'A calmer home screen', tag: 'Product', date: 'Today', pinned: false },
];
const goals: Goal[] = [{ id: 'g1', title: 'Learn', detail: '', progress: 98, date: 'Dec 1' }];

describe('tasks', () => {
  it('filters by title, list, and priority, case-insensitively', () => {
    expect(filterTasks(tasks, 'ROAD')).toHaveLength(1);
    expect(filterTasks(tasks, 'personal')[0].id).toBe('2');
    expect(filterTasks(tasks, 'high')[0].id).toBe('1');
    expect(filterTasks(tasks, '   ')).toEqual(tasks);
  });
  it('toggles completion and deletes only the chosen task', () => {
    expect(toggleTask(tasks, '1')[0].done).toBe(true);
    expect(toggleTask(tasks, 'missing')).toEqual(tasks);
    expect(deleteTask(tasks, '2').map((t) => t.id)).toEqual(['1']);
  });
  it('calculates zero-safe completion and outstanding priority stats', () => {
    expect(dashboardStats(tasks, goals)).toMatchObject({
      complete: 1,
      total: 2,
      percent: 50,
      highPriority: 1,
      goalProgress: 98,
    });
    expect(dashboardStats([], [])).toMatchObject({ percent: 0, goalProgress: 0 });
  });
});
describe('notes and goals', () => {
  it('searches note title, body, and tag', () => {
    expect(filterNotes(notes, 'home')).toEqual(notes);
    expect(filterNotes(notes, 'PRODUCT')).toEqual(notes);
    expect(filterNotes(notes, 'missing')).toEqual([]);
  });
  it('creates and updates a note without duplicating it, then deletes it', () => {
    const revised = { ...notes[0], title: 'Updated' };
    expect(upsertNote(notes, revised)).toEqual([revised]);
    const created = { ...revised, id: 'n2' };
    expect(upsertNote(notes, created)).toEqual([created, ...notes]);
    expect(deleteNote(notes, 'n1')).toEqual([]);
  });
  it('clamps goal progress at 100', () => {
    expect(addGoalProgress(goals, 'g1')[0].progress).toBe(100);
    expect(addGoalProgress(goals, 'missing')).toEqual(goals);
  });
  it('toggles habit check-ins per day and drops empty days', () => {
    const checked = toggleHabitCheckIn({}, '2026-01-05', 'Read');
    expect(checked).toEqual({ '2026-01-05': ['Read'] });
    expect(toggleHabitCheckIn(checked, '2026-01-05', 'Read')).toEqual({});
  });
  it('sorts by priority without mutating the input', () => {
    const input: Task[] = [
      { ...tasks[1], priority: 'Low' },
      { ...tasks[0], priority: 'High' },
    ];
    expect(sortByPriority(input).map((t) => t.priority)).toEqual(['High', 'Low']);
    expect(input[0].priority).toBe('Low');
  });
});
describe('focus timer', () => {
  it('reconstructs time after refresh, pauses, and never goes negative', () => {
    expect(secondsRemaining(1000, 25, 11000)).toBe(1490);
    expect(secondsRemaining(null, 25, 5000)).toBe(1500);
    expect(secondsRemaining(null, 25, 5000, 420)).toBe(420);
    expect(secondsRemaining(5000, 25, 15000, 420)).toBe(410);
    expect(secondsRemaining(1000, 1, 121000)).toBe(0);
  });
  it('safely attempts to play chime without throwing when Web Audio is missing', () => {
    expect(() => playFocusChime()).not.toThrow();
  });
});

describe('dates', () => {
  it('builds a Monday-first week and greets by time of day', () => {
    const week = getWeekDays(new Date(2026, 0, 7)); // a Wednesday
    expect(week.map((d) => d.key)).toEqual([
      '2026-01-05',
      '2026-01-06',
      '2026-01-07',
      '2026-01-08',
      '2026-01-09',
      '2026-01-10',
      '2026-01-11',
    ]);
    expect(greetingFor(9, 'Mira')).toBe('Good morning, Mira!');
    expect(greetingFor(13, 'Mira')).toBe('Good afternoon, Mira!');
    expect(greetingFor(23, 'Mira')).toBe('Night owl hours, Mira.');
  });
});

describe('workspace data export and import', () => {
  it('exports and restores workspace state safely', () => {
    localStorage.clear();
    localStorage.setItem('daylo_name', JSON.stringify('Elena'));
    localStorage.setItem('daylo_tasks', JSON.stringify([{ id: '1', title: 'Test export', done: false }]));

    const json = exportWorkspaceData();
    expect(json).toContain('Elena');
    expect(json).toContain('Test export');

    localStorage.clear();
    const result = importWorkspaceData(json);
    expect(result.success).toBe(true);
    expect(result.count).toBeGreaterThanOrEqual(2);
    expect(JSON.parse(localStorage.getItem('daylo_name') || '""')).toBe('Elena');
  });

  it('leaves the disposable AI reply cache out of backups', () => {
    localStorage.clear();
    localStorage.setItem('daylo_ai_cache_abc', JSON.stringify({ reply: 'cached' }));
    expect(exportWorkspaceData()).not.toContain('daylo_ai_cache_abc');
  });

  it('rejects invalid backup JSON strings gracefully', () => {
    expect(importWorkspaceData('not-json').success).toBe(false);
    expect(importWorkspaceData('[]').success).toBe(false);
    expect(importWorkspaceData('{}').success).toBe(false);
  });
});
