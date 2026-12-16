'use client';

import { CalendarClock } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { useTaskDetail } from '@/components/tasks/TaskDetailProvider';
import { addDays, formatDay, formatTime, minutesOfDay, nowTime, weekDays } from '@/lib/dates';
import type { Settings, Task } from '@/lib/db/schema';
import styles from './TodayRail.module.css';

/** Height of one minute on the timeline, in pixels (48px an hour). */
const PX = 0.8;
const DEFAULT_MINUTES = 30;
const WEEKDAY = new Intl.DateTimeFormat(undefined, { weekday: 'narrow' });

/**
 * Gives each timed item a lane so overlapping ones sit side by side. Items are sorted by start time; a group is a run
 * of items that overlap one another, and every item in a group shares the group's lane count.
 */
export function layoutLanes(items: { start: number; minutes: number }[]): { lane: number; of: number }[] {
  const result: { lane: number; of: number }[] = [];
  let group: number[] = [];
  let laneEnds: number[] = [];
  let groupEnd = -Infinity;
  const close = () => {
    for (const index of group) result[index]!.of = laneEnds.length;
    group = [];
    laneEnds = [];
  };
  items.forEach((item, index) => {
    const end = item.start + Math.max(item.minutes, 18);
    if (item.start >= groupEnd) close();
    let lane = laneEnds.findIndex((laneEnd) => laneEnd <= item.start);
    if (lane === -1) lane = laneEnds.push(end) - 1;
    else laneEnds[lane] = end;
    result[index] = { lane, of: 1 };
    group.push(index);
    groupEnd = Math.max(groupEnd, end);
  });
  close();
  return result;
}

const isOpen = (task: Task) => task.deletedAt === null && task.completedAt === null;

/** Re-renders every minute so the "now" line moves. */
function useNowMinutes(): number | null {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    const tick = () => setNow(minutesOfDay(nowTime()));
    const first = window.setTimeout(tick, 0);
    const timer = window.setInterval(tick, 60_000);
    return () => {
      window.clearTimeout(first);
      window.clearInterval(timer);
    };
  }, []);
  return now;
}

/**
 * The right-hand column on wide screens: the week at a glance, today's timed tasks on an hour-by-hour timeline with
 * a line for now, and the next three days. Hidden on narrower screens, where Today stays a single column.
 */
export function TodayRail({ tasks, today, settings }: { tasks: Task[]; today: string; settings: Settings }) {
  const detail = useTaskDetail();
  const now = useNowMinutes();

  const week = useMemo(() => {
    const counts = new Map<string, number>();
    for (const task of tasks)
      if (isOpen(task) && task.dueDate) counts.set(task.dueDate, (counts.get(task.dueDate) ?? 0) + 1);
    return weekDays(today, settings.weekStartsOn).map((date) => ({ date, count: counts.get(date) ?? 0 }));
  }, [tasks, today, settings.weekStartsOn]);

  const timed = useMemo(
    () =>
      tasks
        .filter((task) => task.deletedAt === null && task.dueDate === today && task.dueTime)
        .map((task) => ({ task, start: minutesOfDay(task.dueTime!), minutes: task.estimate ?? DEFAULT_MINUTES }))
        .sort((a, b) => a.start - b.start || b.minutes - a.minutes),
    [tasks, today],
  );
  const lanes = useMemo(() => layoutLanes(timed), [timed]);

  // Show 8 AM to 9 PM, stretched to fit anything earlier or later.
  const from = Math.floor(Math.min(8 * 60, ...timed.map((item) => item.start)) / 60) * 60;
  const to = Math.ceil(Math.max(21 * 60, ...timed.map((item) => item.start + item.minutes)) / 60) * 60;
  const hours = Array.from({ length: (to - from) / 60 + 1 }, (_, index) => from + index * 60);

  const coming = useMemo(
    () =>
      [1, 2, 3].map((offset) => {
        const date = addDays(today, offset);
        return { date, tasks: tasks.filter((task) => isOpen(task) && task.dueDate === date) };
      }),
    [tasks, today],
  );

  return (
    <aside className={styles.rail} aria-label="Your week and today's schedule">
      <section className={`card ${styles.panel}`}>
        <div className={styles.head}>
          <span className="eyebrow">This week</span>
          <Link href="/upcoming" className={styles.more}>
            Upcoming
          </Link>
        </div>
        <ol className={styles.week}>
          {week.map(({ date, count }) => (
            <li key={date}>
              <Link
                href="/upcoming"
                className={styles.day}
                data-today={date === today || undefined}
                data-past={date < today || undefined}
                aria-label={`${formatDay(date, today)}: ${count} ${count === 1 ? 'task' : 'tasks'}`}
              >
                <span className={styles.weekday}>{WEEKDAY.format(new Date(`${date}T12:00`))}</span>
                <span className={`tabular ${styles.date}`}>{Number(date.slice(8))}</span>
                <span className={styles.dots} aria-hidden="true">
                  {Array.from({ length: Math.min(count, 3) }, (_, index) => (
                    <span key={index} />
                  ))}
                </span>
              </Link>
            </li>
          ))}
        </ol>
      </section>

      <section className={`card ${styles.panel}`}>
        <div className={styles.head}>
          <span className="eyebrow">Today’s schedule</span>
          <span className="eyebrow tabular">{timed.length}</span>
        </div>
        {timed.length === 0 && (
          <p className={styles.empty}>
            <CalendarClock aria-hidden="true" />
            Give a task a time, or use Plan my day, and it shows up here.
          </p>
        )}
        <div className={styles.timeline} style={{ height: (to - from) * PX }}>
          {hours.map((minute) => (
            <div key={minute} className={styles.hour} style={{ top: (minute - from) * PX }}>
              <span className="tabular">
                {formatTime(`${String(minute / 60).padStart(2, '0')}:00`, settings.hour12)}
              </span>
            </div>
          ))}
          {timed.map(({ task, start, minutes }, index) => (
            <button
              key={task.id}
              type="button"
              className={styles.block}
              data-done={task.completedAt !== null || undefined}
              data-short={minutes < 30 || undefined}
              style={{
                top: (start - from) * PX,
                height: Math.max(minutes, 18) * PX,
                // Tasks that overlap in time sit side by side, like a calendar.
                left: `calc(4px + (100% - 6px) * ${lanes[index]!.lane / lanes[index]!.of})`,
                width: `calc((100% - 6px) / ${lanes[index]!.of} - 2px)`,
              }}
              onClick={() => detail.open(task.id)}
            >
              <span className={styles.blockTitle}>{task.title}</span>
              <span className={`tabular ${styles.blockTime}`}>{formatTime(task.dueTime!, settings.hour12)}</span>
            </button>
          ))}
          {now !== null && now >= from && now <= to && (
            <div className={styles.now} style={{ top: (now - from) * PX }} aria-label="Now" />
          )}
        </div>
      </section>

      <section className={`card ${styles.panel}`}>
        <div className={styles.head}>
          <span className="eyebrow">Coming up</span>
        </div>
        <ul className={styles.coming}>
          {coming.map(({ date, tasks: dayTasks }) => (
            <li key={date}>
              <span className={styles.comingDay}>{formatDay(date, today)}</span>
              {dayTasks.length === 0 ? (
                <span className="hint">Nothing yet</span>
              ) : (
                <span className={styles.comingTasks}>
                  {dayTasks
                    .slice(0, 3)
                    .map((task) => task.title)
                    .join(' · ')}
                  {dayTasks.length > 3 && <span className="hint"> +{dayTasks.length - 3} more</span>}
                </span>
              )}
            </li>
          ))}
        </ul>
      </section>
    </aside>
  );
}
