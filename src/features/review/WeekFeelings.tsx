'use client';

import { HeartPulse } from 'lucide-react';
import Link from 'next/link';
import { useMemo } from 'react';
import { ENERGY, MOODS, moodStyle } from '@/features/today/CheckIn';
import { formatDay, WEEKDAY_SHORT, weekdayOf, type ISODate } from '@/lib/dates';
import { useCheckins } from '@/lib/db/hooks';
import { selectFeelings } from '@/lib/select';
import styles from './WeekFeelings.module.css';

const moodOf = (value: number) => MOODS[Math.min(Math.max(Math.round(value), 1), 5) - 1]!;

/** Review's view of the daily check-ins: mood and energy per day, the week's averages, and its journal lines. */
export function WeekFeelings({ week, today }: { week: ISODate[]; today: ISODate }) {
  const checkins = useCheckins(week[0]!);
  const feelings = useMemo(() => selectFeelings(checkins ?? [], week), [checkins, week]);
  if (checkins === undefined) return null;
  const notes = feelings.days.filter((day) => day.note);

  return (
    <section className={`card ${styles.card}`} aria-label="How your week felt">
      <div className={styles.head}>
        <h2 className={styles.title}>How your week felt</h2>
        {feelings.checkedIn > 0 && (
          <span className="hint">
            {feelings.mood !== null && <>Mostly {moodOf(feelings.mood).label.toLowerCase()}</>}
            {feelings.mood !== null && feelings.energy !== null && ' · '}
            {feelings.energy !== null && <>energy {ENERGY[Math.round(feelings.energy) - 1]!.toLowerCase()}</>}
          </span>
        )}
      </div>

      {feelings.checkedIn === 0 ? (
        <p className={styles.empty}>
          <HeartPulse aria-hidden="true" />
          <span>
            No check-ins this week. Answer “How are you today?” on <Link href="/">Today</Link> and your mood and energy
            show up here.
          </span>
        </p>
      ) : (
        <>
          <ol className={styles.days}>
            {feelings.days.map((day) => {
              const mood = day.mood ? moodOf(day.mood) : null;
              return (
                <li key={day.date} className={styles.day} data-future={day.date > today || undefined}>
                  <span
                    className={styles.face}
                    data-mood={mood ? '' : undefined}
                    style={moodStyle(mood?.color)}
                    title={mood ? mood.label : 'No check-in'}
                    aria-label={`${formatDay(day.date, today)}: ${mood ? mood.label : 'no mood'}${
                      day.energy ? `, energy ${ENERGY[day.energy - 1]!.toLowerCase()}` : ''
                    }`}
                  >
                    {mood ? <mood.icon aria-hidden="true" /> : <span aria-hidden="true">·</span>}
                  </span>
                  <span className={styles.energy} aria-hidden="true">
                    <span style={{ height: `${((day.energy ?? 0) / 5) * 100}%` }} />
                  </span>
                  <span className={styles.label}>{WEEKDAY_SHORT[weekdayOf(day.date)]}</span>
                </li>
              );
            })}
          </ol>
          <p className={styles.legend}>Faces show mood; the bar under each is energy.</p>
        </>
      )}

      {notes.length > 0 && (
        <ul className={styles.notes}>
          {notes.map((day) => (
            <li key={day.date}>
              <span className={styles.noteDay}>{formatDay(day.date, today)}</span>
              <span>{day.note}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
