'use client';

import { CalendarClock } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useMemo, useRef } from 'react';
import { useTaskDetail } from '@/components/tasks/TaskDetailProvider';
import { addDays, formatDay, formatTime, minutesOfDay, weekDays } from '@/lib/dates';
import { DEFAULT_BLOCK_MINUTES, layoutLanes, MIN_BLOCK_MINUTES, useNowMinutes } from '@/lib/timeline';
import type { Settings, Task } from '@/lib/db/schema';
import styles from './TodayRail.module.css';

/** Height of one minute on the timeline, in pixels (48px an hour). */
const PX = 0.8;
const WEEKDAY = new Intl.DateTimeFormat(undefined, { weekday: 'narrow' });

const isOpen = (task: Task) => task.deletedAt === null && task.completedAt === null;

/**
 * The right-hand column on wide screens: the week at a glance, today's timed tasks on an hour-by-hour timeline with
 * a line for now, and the next three days. Hidden on narrower screens, where Today stays a single column.
 */
export function TodayRail({ tasks, today, settings }: { tasks: Task[]; today: string; settings: Settings }) {
  const detail = useTaskDetail();
  const now = useNowMinutes();
  const scroller = useRef<HTMLDivElement>(null);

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
        .map((task) => ({ task, start: minutesOfDay(task.dueTime!), minutes: task.estimate ?? DEFAULT_BLOCK_MINUTES }))
        .sort((a, b) => a.start - b.start || b.minutes - a.minutes),
    [tasks, today],
  );
  const lanes = useMemo(() => layoutLanes(timed), [timed]);

  // Show 8 AM to 9 PM, stretched to fit anything earlier or later.
  const from = Math.floor(Math.min(8 * 60, ...timed.map((item) => item.start)) / 60) * 60;
  const to = Math.ceil(Math.max(21 * 60, ...timed.map((item) => item.start + item.minutes)) / 60) * 60;
  const hours = Array.from({ length: (to - from) / 60 + 1 }, (_, index) => from + index * 60);

  // Open the hours at an hour before now (or the first task, if there is no "now" in range yet), once.
  useEffect(() => {
    const element = scroller.current;
    if (!element || now === null || element.dataset.scrolled) return;
    element.dataset.scrolled = '1';
    const target = now >= from && now <= to ? now - 60 : (timed[0]?.start ?? from) - 30;
    element.scrollTop = Math.max(0, (target - from) * PX);
  }, [now, from, to, timed]);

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

      <section className={`card ${styles.panel} ${styles.schedule}`}>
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
        {/* Only the hours scroll, so the column always fits the window without a second scrollbar. */}
        <div ref={scroller} className={styles.scroll}>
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
                  height: Math.max(minutes, MIN_BLOCK_MINUTES) * PX,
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
