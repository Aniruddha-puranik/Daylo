'use client';

import { ArrowRight, Play, Timer, Wind } from 'lucide-react';
import { LayoutGroup, motion } from 'motion/react';
import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { MeditationArt } from '@/components/art/MeditationArt';
import { PageHeader } from '@/components/ui/PageHeader';
import { addDays, diffDays, formatDuration } from '@/lib/dates';
import { useSessions, useToday } from '@/lib/db/hooks';
import { CATEGORIES, MEDITATIONS, pickForNow, type Meditation, type MeditationCategory } from '@/lib/meditation';
import styles from './MeditateView.module.css';

function lengthLabel(meditation: Meditation): string {
  const first = meditation.lengths[0]!;
  const last = meditation.lengths.at(-1)!;
  return first === last ? `${first} min` : `${first}–${last} min`;
}

function partOfDay(hour: number): string {
  if (hour >= 5 && hour < 11) return 'this morning';
  if (hour >= 11 && hour < 17) return 'this afternoon';
  if (hour >= 17 && hour < 21) return 'this evening';
  return 'tonight';
}

export function MeditateView() {
  const today = useToday();
  const sessions = useSessions(addDays(today, -6));
  const [category, setCategory] = useState<MeditationCategory | 'all'>('all');
  // The suggestion depends on the local hour, so it is chosen after mount to match the server render.
  const [hour, setHour] = useState<number | null>(null);
  useEffect(() => {
    const id = window.setTimeout(() => setHour(new Date().getHours()), 0);
    return () => window.clearTimeout(id);
  }, []);

  const featured = pickForNow(hour ?? 12, diffDays('2026-01-01', today));
  const minutesThisWeek = Math.round(
    (sessions ?? [])
      .filter((s) => s.kind === 'meditate' && s.deletedAt === null)
      .reduce((sum, s) => sum + s.minutes, 0),
  );
  const shown = useMemo(
    () => MEDITATIONS.filter((item) => category === 'all' || item.category === category),
    [category],
  );

  return (
    <>
      <PageHeader eyebrow="Wellbeing" title="Meditate">
        Guided sessions with a calm voice to talk you through.
        {minutesThisWeek > 0 && ` ${formatDuration(minutesThisWeek)} this week.`}
      </PageHeader>

      <Link
        href={`/meditate/${featured.id}`}
        className={`${styles.featured} rise`}
        style={{ visibility: hour === null ? 'hidden' : undefined }}
      >
        <MeditationArt motif={featured.motif} palette={featured.palette} className={styles.featuredArt} />
        <div className={styles.featuredBody}>
          <span className="eyebrow">Suggested {partOfDay(hour ?? 12)}</span>
          <h2 className={`display ${styles.featuredTitle}`}>{featured.title}</h2>
          <p className="muted">{featured.blurb}</p>
          <span className={styles.meta}>
            {featured.technique} · {lengthLabel(featured)}
          </span>
          <span className={`btn btn-primary ${styles.play}`}>
            <Play aria-hidden="true" /> Start
          </span>
        </div>
      </Link>

      <LayoutGroup>
        <div className={styles.filters} role="tablist" aria-label="Filter meditations">
          {[{ id: 'all' as const, label: 'All' }, ...CATEGORIES].map((item) => (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={category === item.id}
              className={styles.filter}
              onClick={() => setCategory(item.id)}
            >
              {category === item.id && (
                <motion.span
                  layoutId="meditate-filter"
                  className={styles.filterPill}
                  transition={{ type: 'spring', stiffness: 500, damping: 38 }}
                />
              )}
              <span className={styles.filterLabel}>{item.label}</span>
            </button>
          ))}
        </div>

        <motion.ul layout className={styles.grid}>
          {shown.map((item, index) => (
            <motion.li
              key={item.id}
              layout
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: index * 0.03, type: 'spring', stiffness: 300, damping: 30 }}
            >
              <Link href={`/meditate/${item.id}`} className={`${styles.card} lift`}>
                <MeditationArt motif={item.motif} palette={item.palette} className={styles.cardArt} />
                <span className={styles.cardBody}>
                  <span className={styles.cardTitle}>{item.title}</span>
                  <span className="hint">
                    {item.technique} · {lengthLabel(item)}
                  </span>
                </span>
              </Link>
            </motion.li>
          ))}
        </motion.ul>
      </LayoutGroup>

      <section className={styles.more} aria-label="More ways to unwind">
        <Link href="/breathe" className={`card lift ${styles.moreCard}`}>
          <Wind aria-hidden="true" />
          <span>
            <strong>Breathing exercises</strong>
            <span className="hint">Box, 4-7-8 and coherent breathing, 1 to 10 minutes</span>
          </span>
          <ArrowRight aria-hidden="true" className={styles.arrow} />
        </Link>
        <Link href="/focus" className={`card lift ${styles.moreCard}`}>
          <Timer aria-hidden="true" />
          <span>
            <strong>Focus timer</strong>
            <span className="hint">Carry the calm into a focused work block</span>
          </span>
          <ArrowRight aria-hidden="true" className={styles.arrow} />
        </Link>
      </section>
    </>
  );
}
