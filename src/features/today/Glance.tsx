'use client';

import { ArrowRight, CalendarClock, Timer } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { CountUp } from '@/components/motion/CountUp';
import { MiniBars } from '@/components/motion/MiniBars';
import { ProgressRing } from '@/components/motion/ProgressRing';
import { addDays, formatDuration, formatTime, minutesOfDay, WEEKDAY_SHORT, weekdayOf } from '@/lib/dates';
import { useSessions, useSettings } from '@/lib/db/hooks';
import type { Task } from '@/lib/db/schema';
import styles from './Glance.module.css';

function useMinuteClock(): number | null {
  const [minutes, setMinutes] = useState<number | null>(null);
  useEffect(() => {
    const tick = () => {
      const now = new Date();
      setMinutes(now.getHours() * 60 + now.getMinutes());
    };
    const first = window.setTimeout(tick, 0);
    const id = window.setInterval(tick, 30_000);
    return () => {
      window.clearTimeout(first);
      window.clearInterval(id);
    };
  }, []);
  return minutes;
}

function relative(minutesAway: number): string {
  if (minutesAway <= 0) return 'now';
  if (minutesAway < 60) return `in ${minutesAway} min`;
  const hours = Math.floor(minutesAway / 60);
  const rest = minutesAway % 60;
  return rest ? `in ${hours} h ${rest} min` : `in ${hours} h`;
}

/** Three cards under the hero: how today is going, focus this week, and what is next. */
export function Glance({ today, due, overdue, done }: { today: string; due: Task[]; overdue: number; done: Task[] }) {
  const { hour12, focusMinutes } = useSettings();
  const sessions = useSessions(addDays(today, -6));
  const clock = useMinuteClock();

  const week = useMemo(() => {
    const days = Array.from({ length: 7 }, (_, i) => addDays(today, i - 6));
    const minutes = days.map((day) =>
      (sessions ?? [])
        .filter((s) => s.kind === 'focus' && s.deletedAt === null && s.date === day)
        .reduce((sum, s) => sum + s.minutes, 0),
    );
    return { days, minutes };
  }, [sessions, today]);
  const focusToday = Math.round(week.minutes[6] ?? 0);

  const total = due.length + overdue + done.length;
  const progress = total ? done.length / total : 0;
  const next = clock === null ? undefined : due.find((task) => task.dueTime && minutesOfDay(task.dueTime) >= clock - 5);

  return (
    <section className={`${styles.glance} stagger`} aria-label="Today at a glance">
      <div className={`card lift ${styles.card}`}>
        <ProgressRing value={progress} size={68} label={`${done.length} of ${total} tasks done`}>
          <span className={styles.ringValue}>
            <CountUp value={Math.round(progress * 100)} />%
          </span>
        </ProgressRing>
        <div className={styles.body}>
          <span className="eyebrow">Today</span>
          <strong className={styles.big}>
            <CountUp value={done.length} /> <span className="muted">of {total}</span>
          </strong>
          <span className="hint">
            {total === 0 ? 'Nothing due yet' : progress === 1 ? 'All done. Lovely.' : 'tasks done'}
          </span>
        </div>
      </div>

      <Link href="/focus" className={`card lift ${styles.card} ${styles.stack}`}>
        <div className={styles.row}>
          <span className="eyebrow">Focus</span>
          <Timer className={styles.icon} aria-hidden="true" />
        </div>
        <strong className={styles.big}>
          <CountUp value={focusToday} format={(n) => formatDuration(Math.round(n))} />
        </strong>
        <MiniBars
          values={week.minutes}
          labels={week.days.map(
            (day, i) => `${WEEKDAY_SHORT[weekdayOf(day)]}: ${Math.round(week.minutes[i] ?? 0)} min`,
          )}
          height={30}
        />
        <span className="hint">{focusToday ? 'Last 7 days' : `Try one ${focusMinutes}-minute block`}</span>
      </Link>

      <div className={`card lift ${styles.card} ${styles.stack} ${styles.next}`}>
        <div className={styles.row}>
          <span className="eyebrow">Next up</span>
          <CalendarClock className={styles.icon} aria-hidden="true" />
        </div>
        {next?.dueTime && clock !== null ? (
          <>
            <strong className={styles.nextTitle}>{next.title}</strong>
            <span className={styles.when}>
              {formatTime(next.dueTime, hour12)} · {relative(minutesOfDay(next.dueTime) - clock)}
            </span>
            <Link href={`/focus?task=${next.id}`} className={styles.link}>
              Focus on it <ArrowRight aria-hidden="true" />
            </Link>
          </>
        ) : (
          <>
            <strong className={styles.nextTitle}>Open time</strong>
            <span className="hint">No more timed tasks today. A good moment for deep work.</span>
            <Link href="/focus?start=1" className={styles.link}>
              Start focus <ArrowRight aria-hidden="true" />
            </Link>
          </>
        )}
      </div>
    </section>
  );
}
