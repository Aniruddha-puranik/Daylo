'use client';

import { Sparkles, Timer } from 'lucide-react';
import Link from 'next/link';
import { DayScene } from '@/components/art/DayScene';
import { formatLongDay, greeting } from '@/lib/dates';
import styles from './TodayHero.module.css';

export function TodayHero({
  today,
  name,
  summary,
  onPlan,
}: {
  today: string;
  name: string;
  summary: string;
  onPlan?: () => void;
}) {
  return (
    <header className={styles.hero}>
      <DayScene className={styles.scene} />
      <div className={styles.scrim} />
      <div className={styles.actions}>
        {onPlan && (
          <button type="button" className={styles.glass} onClick={onPlan}>
            <Sparkles aria-hidden="true" /> Plan my day
          </button>
        )}
        <Link href="/focus" className={`${styles.glass} ${styles.round}`} aria-label="Start focus">
          <Timer aria-hidden="true" />
        </Link>
      </div>
      <div className={styles.text}>
        <p className={styles.date}>{formatLongDay(today)}</p>
        <h1 className={`display ${styles.title}`} suppressHydrationWarning>
          {greeting()}
          {name ? `, ${name}` : ''}
        </h1>
        <p className={styles.summary}>{summary}</p>
      </div>
    </header>
  );
}
