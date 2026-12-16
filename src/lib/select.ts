import { addDays, diffDays, toISODate, weekdayOf, type ISODate } from './dates';
import type { Checkin, Habit, HabitLog, Session, Task } from './db/schema';

/**
 * Pure views over the stored records. Components ask for "today's tasks", never filter inline,
 * so every screen agrees on what overdue, today and done mean.
 */

const open = (task: Task) => task.deletedAt === null && task.completedAt === null;

/** Timed tasks first in time order, then by priority, then in the order they were added. */
export function compareTasks(a: Task, b: Task): number {
  if (a.dueDate !== b.dueDate) {
    if (a.dueDate === null) return 1;
    if (b.dueDate === null) return -1;
    return a.dueDate < b.dueDate ? -1 : 1;
  }
  if (a.dueTime !== b.dueTime) {
    if (a.dueTime === null) return 1;
    if (b.dueTime === null) return -1;
    return a.dueTime < b.dueTime ? -1 : 1;
  }
  if (a.priority !== b.priority) return a.priority - b.priority;
  return a.order - b.order;
}

export const sortTasks = (tasks: Task[]) => [...tasks].sort(compareTasks);

const completedOn = (task: Task, day: ISODate) =>
  task.deletedAt === null && task.completedAt !== null && toISODate(new Date(task.completedAt)) === day;

export function selectToday(tasks: Task[], today: ISODate) {
  const overdue = sortTasks(tasks.filter((task) => open(task) && task.dueDate !== null && task.dueDate < today));
  const due = sortTasks(tasks.filter((task) => open(task) && task.dueDate === today));
  const done = tasks
    .filter((task) => completedOn(task, today))
    .sort((a, b) => (b.completedAt ?? 0) - (a.completedAt ?? 0));
  const planned = due.reduce((sum, task) => sum + (task.estimate ?? 0), 0);
  return { overdue, due, done, planned };
}

export type DayGroup = { date: ISODate; tasks: Task[] };

export function selectUpcoming(tasks: Task[], today: ISODate, days = 14) {
  const overdue = sortTasks(tasks.filter((task) => open(task) && task.dueDate !== null && task.dueDate < today));
  const groups: DayGroup[] = Array.from({ length: days }, (_, index) => ({ date: addDays(today, index), tasks: [] }));
  const later: Task[] = [];
  for (const task of sortTasks(tasks.filter(open))) {
    if (task.dueDate === null || task.dueDate < today) continue;
    const offset = diffDays(today, task.dueDate);
    if (offset < days) groups[offset]!.tasks.push(task);
    else later.push(task);
  }
  return { overdue, groups, later };
}

export function selectInbox(tasks: Task[]) {
  return sortTasks(tasks.filter((task) => open(task) && task.projectId === null));
}

export function selectProject(tasks: Task[], projectId: string) {
  const all = tasks.filter((task) => task.deletedAt === null && task.projectId === projectId);
  return {
    open: sortTasks(all.filter((task) => task.completedAt === null)),
    done: all.filter((task) => task.completedAt !== null).sort((a, b) => (b.completedAt ?? 0) - (a.completedAt ?? 0)),
  };
}

export function countOpen(tasks: Task[], today: ISODate) {
  let todayCount = 0;
  let inbox = 0;
  const byProject = new Map<string, number>();
  for (const task of tasks) {
    if (!open(task)) continue;
    if (task.dueDate !== null && task.dueDate <= today) todayCount += 1;
    if (task.projectId === null) inbox += 1;
    else byProject.set(task.projectId, (byProject.get(task.projectId) ?? 0) + 1);
  }
  return { today: todayCount, inbox, byProject };
}

export function searchTasks(tasks: Task[], query: string, limit = 8): Task[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  return sortTasks(
    tasks.filter((task) => {
      if (task.deletedAt !== null) return false;
      const haystack = `${task.title} ${task.notes}`.toLowerCase();
      return words.every((word) => haystack.includes(word));
    }),
  )
    .sort((a, b) => Number(a.completedAt !== null) - Number(b.completedAt !== null))
    .slice(0, limit);
}

// ---- habits ----

export const isPlanned = (habit: Habit, day: ISODate) => habit.days.includes(weekdayOf(day));

/** How many times each habit was done on each day. */
export function habitCounts(logs: HabitLog[]): Map<string, Map<ISODate, number>> {
  const counts = new Map<string, Map<ISODate, number>>();
  for (const log of logs) {
    if (log.deletedAt !== null) continue;
    const days = counts.get(log.habitId) ?? new Map<ISODate, number>();
    // Logs written before counted habits existed have no count: they mean "done once".
    days.set(log.date, log.count ?? 1);
    counts.set(log.habitId, days);
  }
  return counts;
}

/** The days each habit was completed: reached its daily goal (once, for a simple habit). */
export function habitDays(logs: HabitLog[], habits: Pick<Habit, 'id' | 'target'>[] = []): Map<string, Set<ISODate>> {
  const targets = new Map(habits.map((habit) => [habit.id, habit.target ?? 1]));
  const days = new Map<string, Set<ISODate>>();
  for (const [habitId, counts] of habitCounts(logs)) {
    const target = targets.get(habitId) ?? 1;
    days.set(habitId, new Set([...counts].filter(([, count]) => count >= target).map(([date]) => date)));
  }
  return days;
}

/**
 * Consecutive planned days completed, counting back from today. Today only breaks the streak once it is over,
 * so a streak does not drop to zero every morning. Unplanned days are skipped, not counted.
 */
export function habitStreak(habit: Habit, done: Set<ISODate>, today: ISODate): number {
  let streak = 0;
  for (let offset = 0; offset < 3650; offset += 1) {
    const day = addDays(today, -offset);
    if (day < toISODate(new Date(habit.createdAt)) && !done.has(day)) break;
    if (!isPlanned(habit, day)) continue;
    if (done.has(day)) streak += 1;
    else if (offset > 0) break;
  }
  return streak;
}

/** Share of planned days completed in a date range, 0–1, or null when nothing was planned. */
export function habitRate(habits: Habit[], days: Map<string, Set<ISODate>>, range: ISODate[]): number | null {
  let planned = 0;
  let completed = 0;
  for (const habit of habits) {
    const created = toISODate(new Date(habit.createdAt));
    for (const day of range) {
      if (day < created || !isPlanned(habit, day)) continue;
      planned += 1;
      if (days.get(habit.id)?.has(day)) completed += 1;
    }
  }
  return planned === 0 ? null : completed / planned;
}

// ---- weekly review ----

export function selectWeek(tasks: Task[], sessions: Session[], range: ISODate[]) {
  const first = range[0]!;
  const last = range[range.length - 1]!;
  const inRange = (day: ISODate) => day >= first && day <= last;
  const perDay = range.map((date) => ({ date, tasks: 0, focus: 0 }));
  const index = new Map(range.map((date, i) => [date, i]));
  const completed: Task[] = [];

  for (const task of tasks) {
    if (task.deletedAt !== null || task.completedAt === null) continue;
    const day = toISODate(new Date(task.completedAt));
    if (!inRange(day)) continue;
    completed.push(task);
    perDay[index.get(day)!]!.tasks += 1;
  }
  let mindful = 0;
  for (const session of sessions) {
    if (session.deletedAt !== null || !inRange(session.date)) continue;
    if (session.kind === 'focus') perDay[index.get(session.date)!]!.focus += session.minutes;
    else mindful += session.minutes;
  }
  return {
    perDay,
    completed: completed.sort((a, b) => (b.completedAt ?? 0) - (a.completedAt ?? 0)),
    focusMinutes: Math.round(perDay.reduce((sum, day) => sum + day.focus, 0)),
    /** Breathing and meditation, together. */
    mindfulMinutes: Math.round(mindful),
  };
}

// ---- check-ins ----

export type FeelingDay = { date: ISODate; mood: number | null; energy: number | null; note: string };

/** Each day's mood and energy over a range, with the averages of the days that have them. */
export function selectFeelings(checkins: Checkin[], range: ISODate[]) {
  const byDate = new Map(checkins.filter((checkin) => checkin.deletedAt === null).map((c) => [c.date, c]));
  const days: FeelingDay[] = range.map((date) => {
    const checkin = byDate.get(date);
    return { date, mood: checkin?.mood ?? null, energy: checkin?.energy ?? null, note: checkin?.note ?? '' };
  });
  const average = (values: (number | null)[]) => {
    const present = values.filter((value): value is number => value !== null);
    return present.length ? present.reduce((sum, value) => sum + value, 0) / present.length : null;
  };
  return {
    days,
    mood: average(days.map((day) => day.mood)),
    energy: average(days.map((day) => day.energy)),
    checkedIn: days.filter((day) => day.mood !== null || day.energy !== null || day.note).length,
  };
}
